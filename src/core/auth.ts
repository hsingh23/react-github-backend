import { GitHubUser, ClientConfig } from "../types";

const TOKEN_KEY = "rgb_github_token";
const USER_KEY = "rgb_github_user";

export function getStoredToken(): string | null {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

export function storeToken(token: string) {
    try { localStorage.setItem(TOKEN_KEY, token); } catch { /* ignore */ }
}

export function clearToken() {
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
}

export function getStoredUser(): GitHubUser | null {
    try {
        const u = localStorage.getItem(USER_KEY);
        return u ? JSON.parse(u) : null;
    } catch {
        return null;
    }
}

export function storeUser(user: GitHubUser) {
    try { localStorage.setItem(USER_KEY, JSON.stringify(user)); } catch { /* ignore */ }
}

export function clearUser() {
    try { localStorage.removeItem(USER_KEY); } catch { /* ignore */ }
}

// ─── OAuth popup login ────────────────────────────────────
export function loginWithGitHub(config: ClientConfig): Promise<{ token: string }> {
    return new Promise((resolve, reject) => {
        const authServer = config.authServer || "https://auth.mavo.io";

        const state = JSON.stringify({
            url: typeof window !== 'undefined' ? window.location.origin : '',
            backend: "Github",
        });

        const url = new URL("https://github.com/login/oauth/authorize");
        url.searchParams.set("client_id", config.githubClientId || "7e08e016048000bc594e");
        url.searchParams.set("redirect_uri", authServer);
        url.searchParams.set("scope", "repo");
        url.searchParams.set("state", state);

        const w = 800, h = 600;
        const left = window.screenX + (window.innerWidth - w) / 2;
        const top = window.screenY + (window.innerHeight - h) / 2;

        const popup = window.open(
            url.toString(),
            "ghAuth",
            `width=${w},height=${h},left=${left},top=${top},popup=1`
        );

        if (!popup) {
            reject(new Error("Popup blocked. Please allow popups."));
            return;
        }

        const onMessage = (e: MessageEvent) => {
            if (e.origin !== authServer) return;
            const { token } = e.data || {};
            if (token) {
                cleanup();
                storeToken(token);
                resolve({ token });
            } else if (e.data?.error) {
                cleanup();
                reject(new Error(e.data.error));
            }
        };

        const checkClosed = setInterval(() => {
            if (popup.closed) {
                cleanup();
                reject(new Error("Auth cancelled"));
            }
        }, 500);

        const timeout = setTimeout(() => {
            cleanup();
            popup.close();
            reject(new Error("Auth timed out"));
        }, 120_000);

        const cleanup = () => {
            window.removeEventListener("message", onMessage);
            clearInterval(checkClosed);
            clearTimeout(timeout);
        };

        window.addEventListener("message", onMessage);
    });
}
