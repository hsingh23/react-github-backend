# One-Shot Recreation Prompt — react-github-backend

Give this prompt to a coding agent to recreate this library from scratch.
The result should be functionally equivalent to the repository as of
2026-09-08.

---

## Goal

Build `react-github-backend`, a standalone React hooks library (TypeScript)
that uses a GitHub repository as a **serverless CMS backend**: GitHub OAuth
login from the browser, file reads, atomic multi-file commits via the GitHub
REST v3 Git Data API, client-side image compression, and deploy-status
tracking for Netlify/Vercel — with no backend server and no git client
dependency.

## Stack

- TypeScript (strict), React 19, `react-dom`.
- Vite 7 library mode + `vite-plugin-dts` -> dual output
  (`dist/index.js` ESM, `dist/index.cjs` CJS, `dist/index.d.ts`).
- Bun as package manager. `"type": "commonjs"` in `package.json` is
  intentional (Vite owns output formats).
- Dependencies: `react`, `react-dom`, `@tanstack/react-query` (declared for
  future caching; NOT imported by any source file). No other runtime deps —
  native `fetch` only.

## Data Model (`src/types.ts`)

```ts
interface GitHubUser { login: string; avatar_url: string; name: string | null }
interface TreeEntry  { path: string; mode: "100644"|"100755"|"040000"|"160000"|"120000";
                       type: "blob"|"tree"|"commit"; sha: string | null }
interface CommitFile { path: string; content: string | null }  // null = delete
interface ClientConfig {
  githubClientId?: string;      // fallback client id built in when omitted
  repoOwner: string; repoName: string; branch: string;
  authServer?: string;          // default "https://auth.mavo.io"
}
```

## Public API (all re-exported flat from `src/index.ts`)

Components/hooks (`src/react/`):

- `GitHubProvider({ config, children })` — single React context holding
  `ClientConfig`, memoized once; every hook throws outside the provider
  (`useGitHubContext` internal).
- `useAuth()` -> `{ user, token, isLoading, login, logout }` — seeds from
  localStorage, revalidates stored token via `GET /user` on mount (clear on
  401), `login()` runs the OAuth popup flow then fetches the user.
- `useGitHub()` -> `{ isReady, readFile, commitFiles, resolveUrl,
  resolveLocal }` — `readFile`/`commitFiles` reject when no token;
  `isReady = !!token && !!user`.
- `useDeploy()` -> `{ deployState, errorMessage, startTracking,
  resetTracking }`; `DeployState = 'IDLE' | 'WAITING_FOR_TRIGGER' |
  'BUILDING' | 'READY' | 'ERROR'`.

Core functions (`src/core/`):

- `loginWithGitHub(config)` — popup OAuth via the auth bridge; resolves
  `{ token }`; handles popup-blocked / user-closed / 120 s timeout.
- `getStoredToken/storeToken/clearToken/getStoredUser/storeUser/clearUser` —
  localStorage keys `rgb_github_token`, `rgb_github_user`.
- `getUser(token)` — `GET /user`.
- `getFileContent(config, token, path)` — contents API with
  `If-None-Match: ""` (cache bust) at `config.branch`; returns
  `{ content, sha }`; decodes base64 to UTF-8 text; over 1 MB it reads the blob.
- `batchCommit(config, token, files, message, onProgress?)` — atomic write
  (see design decision D2).
- `getLatestCommitStatus(config, token)` — branch tip sha + combined status;
  returns `{ state, statuses }`.
- `compressImage(file, maxWidth=1800, quality=0.8)` — canvas resize + JPEG
  re-encode; passthrough for non-images/SSR.
- `fileToBase64(file)` — FileReader data-URL.
- `getCdnUrl(config, path, cacheBuster?)` —
  `https://cdn.jsdelivr.net/gh/<owner>/<repo>@<branch>/<path>[?v=...]`.
- `getLocalUrl(repoPath)` — strip leading `public/` -> `/<path>`.

## Design Decisions (all mandatory)

- **D1 Extraction shape**: standalone package with flat re-exports; two
  layers — `src/core/` framework-free logic, `src/react/` bindings. No code
  references any parent app.
- **D2 Git Data API, not a git client**: `batchCommit` performs
  GET ref -> POST blob per file (utf-8, or base64 when content starts with
  `data:`; `content: null` = deletion) -> POST tree with `base_tree` =
  branch tip's tree -> POST commit (parent = tip) -> PATCH ref. Sequential
  awaited blob posts. Progress callback at each stage. NEVER add
  `isomorphic-git` or similar.
- **D3 OAuth bridge**: authorize URL `github.com/login/oauth/authorize` with
  `redirect_uri` = auth bridge (default `https://auth.mavo.io`),
  `scope=repo`, `state` = JSON `{ url: window.location.origin, backend:
  "Github" }`; bridge returns token via origin-checked `postMessage`;
  persist token+user in localStorage (not cookies). A fallback client id is
  hardcoded when `githubClientId` is omitted.
- **D4 Browser-heavy lifting**: compress images client-side before blob
  upload; resolve assets to jsDelivr CDN URLs (with optional cache-buster)
  or local `public/`-stripped paths; track deploys by polling combined
  commit status every 1500 ms — any `pending` -> BUILDING, `success` ->
  READY, `failure`/`error` -> ERROR, 60 attempts -> timeout ERROR. Guard
  all browser APIs with `typeof window !== 'undefined'`.
- **D5 Packaging**: Vite library mode, dual CJS/ESM + dts; `exports` map
  pointing at the three dist files.

## Build Order

1. `package.json`, `tsconfig.json`, `vite.config.ts` (library mode, dts),
   `.gitignore`; `bun install`.
2. `src/types.ts` -> `src/core/utils.ts` (pure functions) -> `src/core/auth.ts`
   -> `src/core/client.ts` -> `src/core/netlify.ts` -> `src/core/images.ts`.
3. `src/react/provider.tsx` -> `useAuth.ts` -> `useGitHub.ts` ->
   `useDeploy.ts`; `src/index.ts` flat re-exports.
4. `README.md` (usage: provider setup, all three hooks, utilities) and
   `AGENT.md` (integration notes: no git clients, localStorage constraint,
   resolveLocal for asset paths).

## Acceptance Criteria

1. `bun run build` emits `dist/index.js`, `dist/index.cjs`, `dist/index.d.ts`
   with no errors.
2. In a consumer React app: wrap in `GitHubProvider`; `useAuth().login()`
   completes the popup flow against the mavo.io bridge and persists the
   token across reloads; `logout()` clears it.
3. `readFile("public/data.json")` returns decoded content and sha.
4. `commitFiles([...])` with one utf-8 file, one `data:`-prefixed base64
   image, and one `content: null` deletion produces a single commit on
   GitHub containing exactly those changes; the progress callback fires for
   each stage.
5. `resolveUrl("public/img.jpg")` returns a jsDelivr URL that serves the
   committed image; `resolveLocal("public/img.jpg")` returns `/img.jpg`.
6. `compressImage` reduces a large JPEG above `maxWidth` to a width-capped
   JPEG.
7. With the repo connected to Netlify, `useDeploy().startTracking()` after a
   commit walks `WAITING_FOR_TRIGGER -> BUILDING -> READY` (or `ERROR` on
   failed deploy / ~90 s timeout).
8. No runtime dependency on anything except React; native `fetch` only; no
   environment variables read (all config via `ClientConfig` at runtime).

## Out of Scope

Tests (none exist), directory listing APIs, merge/rebase semantics, cookie-
based sessions, React Query caching (dependency is declared but unused).
