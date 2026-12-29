import { GitHubUser, ClientConfig, CommitFile, TreeEntry } from "../types";
import { encodePath } from "./utils";

const API = "https://api.github.com";

function headers(token: string) {
    return {
        Authorization: `token ${token}`,
        Accept: "application/vnd.github.v3+json",
    };
}

export async function getUser(token: string): Promise<GitHubUser> {
    const res = await fetch(`${API}/user`, { headers: headers(token) });
    if (!res.ok) {
        if (res.status === 401) throw new Error("401 Unauthorized");
        throw new Error("Failed to fetch user");
    }
    return res.json();
}

function decodeBase64(base64: string): string {
    const bytes = Uint8Array.from(atob(base64.replace(/\n/g, "")), (c) => c.charCodeAt(0));
    return new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
}

export async function getFileContent(
    config: ClientConfig,
    token: string,
    path: string
): Promise<{ content: string; sha: string }> {
    const baseUrl = `${API}/repos/${config.repoOwner}/${config.repoName}`;
    const ref = config.branch ? `?ref=${encodeURIComponent(config.branch)}` : "";
    const res = await fetch(
        `${baseUrl}/contents/${encodePath(path)}${ref}`,
        { headers: { ...headers(token), "If-None-Match": "" } }
    );
    if (!res.ok) throw new Error(`Failed to fetch ${path}`);
    const { sha, content, encoding } = await res.json();
    if (encoding === "base64") return { content: decodeBase64(content), sha };

    // Over 1 MB the contents API leaves the content out; the blob has it.
    const blobRes = await fetch(`${baseUrl}/git/blobs/${sha}`, { headers: headers(token) });
    if (!blobRes.ok) throw new Error(`Failed to fetch ${path}`);
    return { content: decodeBase64((await blobRes.json()).content), sha };
}

export async function batchCommit(
    config: ClientConfig,
    token: string,
    filesToCommit: CommitFile[],
    commitMessage: string,
    onProgress?: (msg: string) => void
): Promise<void> {
    const h = headers(token);
    const baseUrl = `${API}/repos/${config.repoOwner}/${config.repoName}`;
    const branch = config.branch;

    try {
        onProgress?.("Getting latest commit...");
        // GitHub lets browsers reuse this response for 60s, which would build on a stale commit.
        const refRes = await fetch(`${baseUrl}/git/refs/heads/${branch}`, { headers: h, cache: "no-store" });
        if (!refRes.ok) throw new Error("Failed to fetch branch ref");
        const refData = await refRes.json();
        const latestCommitSha = refData.object.sha;

        const commitRes = await fetch(`${baseUrl}/git/commits/${latestCommitSha}`, { headers: h });
        const commitData = await commitRes.json();
        const baseTreeSha = commitData.tree.sha;

        onProgress?.("Creating new file blobs...");
        const tree: TreeEntry[] = [];
        for (let i = 0; i < filesToCommit.length; i++) {
            const file = filesToCommit[i];
            if (file.content === null) {
                tree.push({ path: file.path, mode: "100644", type: "blob", sha: null });
            } else {
                // Only a real base64 data URL: a text file may start with "data:" too (YAML).
                const dataUrlPrefix = /^data:[^,\n]*;base64,/.exec(file.content)?.[0];
                const encoding = dataUrlPrefix ? "base64" : "utf-8";
                const content = file.content.slice(dataUrlPrefix?.length ?? 0);
                const blobRes = await fetch(`${baseUrl}/git/blobs`, {
                    method: "POST",
                    headers: { ...h, "Content-Type": "application/json" },
                    body: JSON.stringify({ content, encoding }),
                });
                if (!blobRes.ok) throw new Error(`Failed to create blob for ${file.path}`);
                const blobData = await blobRes.json();
                tree.push({ path: file.path, mode: "100644", type: "blob", sha: blobData.sha });
            }
        }

        onProgress?.("Creating new tree...");
        const treeRes = await fetch(`${baseUrl}/git/trees`, {
            method: "POST",
            headers: { ...h, "Content-Type": "application/json" },
            body: JSON.stringify({ base_tree: baseTreeSha, tree }),
        });
        if (!treeRes.ok) throw new Error("Failed to create tree");
        const treeData = await treeRes.json();
        const newTreeSha = treeData.sha;

        onProgress?.("Creating commit...");
        const newCommitRes = await fetch(`${baseUrl}/git/commits`, {
            method: "POST",
            headers: { ...h, "Content-Type": "application/json" },
            body: JSON.stringify({
                message: commitMessage,
                tree: newTreeSha,
                parents: [latestCommitSha],
            }),
        });
        if (!newCommitRes.ok) throw new Error("Failed to create commit");
        const newCommitData = await newCommitRes.json();

        onProgress?.("Updating ref...");
        const updateRefRes = await fetch(`${baseUrl}/git/refs/heads/${branch}`, {
            method: "PATCH",
            headers: { ...h, "Content-Type": "application/json" },
            body: JSON.stringify({ sha: newCommitData.sha }),
        });
        if (!updateRefRes.ok) throw new Error("Failed to update branch reference");

    } catch (err) {
        console.error("Batch commit failed", err);
        throw err;
    }
}
