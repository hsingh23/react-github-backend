# AGENTS.md

Guide for AI assistants and contributors working on `react-github-backend` —
a React hooks library that uses a GitHub repository as a serverless CMS
backend. See also `AGENT.md`, the original author integration notes (kept
verbatim).

## Commands

```bash
bun install          # install dependencies
bun run build        # vite build -> dist/ (ESM + CJS + .d.ts)
bun run test         # bun test — covers src/core, no hook tests yet
```

There is no dev server; the library is consumed by building `dist/` and
importing it from an app (that is the real integration test).

## Architecture Map

Two layers under `src/`, both re-exported flat by `src/index.ts`:

- **`src/core/` — framework-free logic, plain `fetch` against
  `https://api.github.com` (v3 REST, `Accept: vnd.github.v3+json`).**
  - `auth.ts` — token/user persistence in `localStorage`
    (`rgb_github_token`, `rgb_github_user`) and `loginWithGitHub()`:
    opens a centered popup to `github.com/login/oauth/authorize` with
    `redirect_uri` pointed at an auth bridge (default `https://auth.mavo.io`),
    then receives the token via `postMessage` from the bridge. Handles popup
    blocked / closed / 2-minute timeout.
  - `client.ts` — `getUser`, `getFileContent` (sends `If-None-Match: ""` to
    bypass GitHub's contents cache; decodes base64 in browser or Node), and
    `batchCommit` — the heart of the library: fetch branch ref -> get base
    tree -> create blob per file (data-URL strings are sent as base64,
    `content: null` marks a deletion) -> create tree with `base_tree` ->
    create commit -> PATCH the branch ref. Fully atomic; reports progress via
    optional callback.
  - `netlify.ts` — `getLatestCommitStatus`: resolves branch tip sha, returns
    the combined status (`state` + per-context `statuses`).
  - `images.ts` — `compressImage` (canvas resize to `maxWidth`, JPEG output
    at `quality`; no-ops for non-images and non-browser envs) and
    `fileToBase64`.
  - `utils.ts` — `getCdnUrl` (jsDelivr `@branch` URL, optional cache-buster
    query) and `getLocalUrl` (strips a leading `public/` to make an app-local
    path).
- **`src/react/` — React bindings.**
  - `provider.tsx` — `GitHubProvider` holds `ClientConfig` (memoized once
    via `useState` initializer) and the login in a single context; all hooks
    throw outside it.
  - `useAuth.ts`, `authState.ts` — seeds state from `localStorage`, revalidates the stored
    token with `getUser` on mount (clears it on 401), exposes
    `login`/`logout`. The state lives in the provider, so a login or
    logout reaches every hook.
  - `useGitHub.ts` — `readFile`, `commitFiles` (both reject without a token),
    plus the URL resolvers and an `isReady` flag.
  - `useDeploy.ts` — state machine `IDLE | WAITING_FOR_TRIGGER | BUILDING |
    READY | ERROR`; `startTracking()` polls the combined commit status every
    1.5 s, treats any `pending` as building, stops on
    `success`/`failure`/`error`, errors after 60 attempts.

## Conventions

- Plain TypeScript, no runtime dependencies beyond React; the GitHub v3 REST
  API is called with native `fetch`. **Never add a git client library
  (e.g. `isomorphic-git`)** — direct Git-Data-API commits are a core design
  decision (see `architectural-diary/decisions/`).
- Browser-first, but guard `typeof window !== 'undefined'` where SSR/Node may
  execute code (`client.ts` decode path, `images.ts`).
- Public surface is flat: everything is re-exported from `src/index.ts`.
- Dual CJS/ESM output comes from `vite.config.ts` library mode +
  `vite-plugin-dts`; keep `exports` in `package.json` in sync with the build
  outputs.

## Gotchas

- `package.json` declares `@tanstack/react-query` but nothing in `src/`
  imports it — presumably reserved for a future caching layer. Don't rely on
  it being used; don't remove it without checking consumers.
- `package.json` has `"type": "commonjs"` while the source is ESM/TS — Vite
  handles the output formats; don't "fix" this by hand.
- Any `pending` combined status counts as "building", even before Netlify picks
  the commit up.
- `compressImage` always converts to JPEG (transparency loss) — intended.
- Tokens live in `localStorage`, not cookies: the `auth.mavo.io` bridge
  communicates via popup `postMessage` and standard storage; do not switch
  persistence mechanisms casually.
- A fallback OAuth client id is hardcoded in `src/core/auth.ts` when
  `githubClientId` is omitted. It is a public client id (not a secret), but
  prefer configuring your own.
- `getFileContent` reads from `config.branch` and expects the caller to know the
  path; no directory listing is implemented. Files over 1 MB come from the blob
  API, because the contents API leaves their content out.

## Verifying Changes

1. `bun run build` must succeed and emit `dist/index.js`, `dist/index.cjs`,
   `dist/index.d.ts`.
2. Smoke-test in a consumer app: wrap in `GitHubProvider`, call `login()`,
   `readFile()`, then `commitFiles()` on a scratch repo and confirm the
   commit appears on GitHub and `useDeploy().startTracking()` reaches
   `READY` (with the repo connected to Netlify/Vercel).

## Pointers

- Usage docs: `README.md`
- History and rationale: `CHANGELOG.md`, `architectural-diary/`
- One-shot recreation spec: `prompt.md`
