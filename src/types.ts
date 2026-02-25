export interface GitHubUser {
    login: string;
    avatar_url: string;
    name: string | null;
}

export interface TreeEntry {
    path: string;
    mode: "100644" | "100755" | "040000" | "160000" | "120000";
    type: "blob" | "tree" | "commit";
    sha: string | null;
}

export interface CommitFile {
    path: string;
    content: string | null; // null means delete
}

export interface ClientConfig {
    githubClientId?: string; // e.g. "7e08e016048000bc594e"
    repoOwner: string;
    repoName: string;
    branch: string;
    authServer?: string;    // e.g. "https://auth.mavo.io"
}
