import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { batchCommit, getFileContent } from "../src/core/client";
import { getLatestCommitStatus } from "../src/core/netlify";
import { getCdnUrl } from "../src/core/utils";

const config = { repoOwner: "o", repoName: "r", branch: "cms" };
const repoUrl = "https://api.github.com/repos/o/r";
const base64 = (text: string) => Buffer.from(text).toString("base64");

type Call = { method: string; url: string; cache?: string; body?: any };
let calls: Call[];
let responses: Record<string, unknown>;
let fetchSpy: any;

beforeEach(() => {
    calls = [];
    fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (url: string, init: RequestInit = {}) => {
        const method = init.method ?? "GET";
        calls.push({ method, url, cache: init.cache, body: init.body && JSON.parse(init.body as string) });
        const json = responses[`${method} ${url.replace(repoUrl, "")}`];
        return { ok: json !== undefined, status: json === undefined ? 404 : 200, json: async () => json };
    }) as any);
});
afterEach(() => fetchSpy.mockRestore());

describe("getFileContent", () => {
    afterEach(() => {
        delete (globalThis as any).window;
    });

    test("decodes UTF-8 in a browser, so an edit does not garble the text", async () => {
        (globalThis as any).window = globalThis;
        const text = "Café नमस्ते 🎉";
        const wrapped = base64(text).replace(/(.{10})/g, "$1\n");
        responses = {
            "GET /contents/public/data.json?ref=cms": { sha: "s1", encoding: "base64", content: wrapped },
        };
        expect(await getFileContent(config, "t", "public/data.json")).toEqual({ content: text, sha: "s1" });
    });

    test("reads a file over 1 MB from its blob instead of returning it empty", async () => {
        responses = {
            "GET /contents/big.json?ref=cms": { sha: "s2", encoding: "none", content: "" },
            "GET /git/blobs/s2": { sha: "s2", encoding: "base64", content: base64("[1,2,3]") },
        };
        expect((await getFileContent(config, "t", "big.json")).content).toBe("[1,2,3]");
    });

    test("keeps # and ? in the file name", async () => {
        responses = {
            "GET /contents/notes/C%23%3F.md?ref=cms": { sha: "s3", encoding: "base64", content: base64("hi") },
        };
        expect((await getFileContent(config, "t", "notes/C#?.md")).content).toBe("hi");
        expect(getCdnUrl(config, "a b/#1.png", "v 1")).toBe(
            "https://cdn.jsdelivr.net/gh/o/r@cms/a%20b/%231.png?v=v%201"
        );
    });
});

describe("batchCommit", () => {
    beforeEach(() => {
        responses = {
            "GET /git/refs/heads/cms": { object: { sha: "tip" } },
            "GET /git/commits/tip": { tree: { sha: "base" } },
            "POST /git/blobs": { sha: "blob" },
            "POST /git/trees": { sha: "tree" },
            "POST /git/commits": { sha: "commit" },
            "PATCH /git/refs/heads/cms": {},
        };
    });
    const sent = (method: string, path: string) =>
        calls.filter((c) => c.method === method && c.url === repoUrl + path).map((c) => c.body);

    test("writes text, images and deletions as one commit on the branch tip", async () => {
        await batchCommit(
            config,
            "t",
            [
                { path: "a.json", content: '{"é":1}' },
                { path: "b.png", content: "data:image/png;base64,iVBORw0=" },
                { path: "old.txt", content: null },
            ],
            "Update"
        );

        expect(sent("POST", "/git/blobs")).toEqual([
            { content: '{"é":1}', encoding: "utf-8" },
            { content: "iVBORw0=", encoding: "base64" },
        ]);
        expect(sent("POST", "/git/trees")).toEqual([
            {
                base_tree: "base",
                tree: [
                    { path: "a.json", mode: "100644", type: "blob", sha: "blob" },
                    { path: "b.png", mode: "100644", type: "blob", sha: "blob" },
                    { path: "old.txt", mode: "100644", type: "blob", sha: null },
                ],
            },
        ]);
        expect(sent("POST", "/git/commits")).toEqual([{ message: "Update", tree: "tree", parents: ["tip"] }]);
        expect(sent("PATCH", "/git/refs/heads/cms")).toEqual([{ sha: "commit" }]);
    });

    test("stores a text file that starts with data: as text", async () => {
        const yaml = "data:\n  tags: a, b\n";
        await batchCommit(config, "t", [{ path: "config.yml", content: yaml }], "Update");
        expect(sent("POST", "/git/blobs")).toEqual([{ content: yaml, encoding: "utf-8" }]);
    });

    test("leaves the branch alone when a blob fails", async () => {
        delete responses["POST /git/blobs"];
        const log = spyOn(console, "error").mockImplementation(() => {});
        await expect(batchCommit(config, "t", [{ path: "a", content: "x" }], "m")).rejects.toThrow(
            "Failed to create blob for a"
        );
        log.mockRestore();
        expect(sent("PATCH", "/git/refs/heads/cms")).toEqual([]);
    });
});

test("the branch tip and its status are never read from the browser's cache", async () => {
    responses = {
        "GET /git/refs/heads/cms": { object: { sha: "tip" } },
        "GET /commits/tip/status": { state: "pending", statuses: [] },
        "GET /git/commits/tip": { tree: { sha: "base" } },
        "POST /git/trees": { sha: "tree" },
        "POST /git/commits": { sha: "commit" },
        "PATCH /git/refs/heads/cms": {},
    };
    expect(await getLatestCommitStatus(config, "t")).toEqual({ state: "pending", statuses: [] });
    await batchCommit(config, "t", [{ path: "gone", content: null }], "m");

    const mutable = calls.filter((c) => c.method === "GET" && !c.url.includes("/git/commits/"));
    expect(mutable.map((c) => c.cache)).toEqual(["no-store", "no-store", "no-store"]);
});
