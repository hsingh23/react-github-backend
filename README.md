# react-github-backend

A standalone React hooks library for using a GitHub repository as a serverless
CMS backend: authenticate users with GitHub OAuth, read files, write atomic
commits through the GitHub REST API, and watch CI deploys (Netlify/Vercel) go
green — all from the browser, with no backend server of your own.

## Why

Content-driven apps (listings, catalogs, small admin UIs) often need nothing
more than a place to store JSON and images plus a way to publish edits. A
GitHub repository already provides versioned storage, hosting for raw files,
and a deploy pipeline when connected to Netlify/Vercel. This library turns
that into a tiny "database" API: OAuth login, reads, atomic multi-file
commits, image compression, and deploy polling.

The library was extracted into this repository from a parent project where it
lived at `libs/react-github-backend` (the original README install instruction
was `npm install ./libs/react-github-backend`). It has no code coupling to
that project; it is self-contained.

## Features

- **OAuth authentication** — passwordless GitHub OAuth popup flow using the
  `mavo.io` auth bridge; token persisted in `localStorage`.
- **Git database read/write** — reads file contents (with blob sha) and
  creates atomic multi-file commits directly through GitHub's Git Data API
  (blobs -> tree -> commit -> ref update). No local `.git` clone, no merge
  conflicts, no heavy git client dependency.
- **Client-side image optimization** — canvas-based compression/resize in the
  browser before upload.
- **Deployment tracking** — polls GitHub commit statuses to track
  Netlify/Vercel builds through a simple state machine
  (`IDLE -> WAITING_FOR_TRIGGER -> BUILDING -> READY | ERROR`).
- **Asset URL helpers** — resolve repo paths to CDN URLs (jsDelivr) or local
  `public/` paths.
- **Vite-compatible** — ships native ESM and CommonJS builds with TypeScript
  declarations and tree-shakeable exports.

## Installation

```bash
bun install react-github-backend
```

## Setup (Provider)

Wrap your application in `GitHubProvider` and provide your repository details:

```tsx
import { GitHubProvider } from "react-github-backend";

function App() {
  return (
    <GitHubProvider config={{
      githubClientId: "YOUR_CLIENT_ID", // Optional (a fallback is built in)
      repoOwner: "your-username",
      repoName: "your-repo",
      branch: "main",                   // Read from and committed to
      authServer: "https://auth.mavo.io" // Optional
    }}>
      <YourApp />
    </GitHubProvider>
  );
}
```

All configuration is runtime via the `config` prop (`ClientConfig`); this
library reads no environment variables.

## Hooks

### `useAuth()`

Manages authentication state via GitHub OAuth. On mount it validates any
stored token against the GitHub API and clears it on 401.

```tsx
const { user, token, isLoading, login, logout } = useAuth();
```

### `useGitHub()`

Reads files and creates atomic commits.

```tsx
const { isReady, readFile, commitFiles, resolveUrl, resolveLocal } = useGitHub();

// read a file:
const { content, sha } = await readFile("public/data.json");

// perform an atomic commit:
await commitFiles(
  [
    { path: "public/data.json", content: JSON.stringify(data) }, // plain text, not base64
    { path: "public/image.jpg", content: await fileToBase64(file) }, // data: URL
  ],
  "Update my database",
  (progressMessage) => console.log(progressMessage) // optional
);

// point at the CDN copy of a repo asset:
const url = resolveUrl("public/image.jpg", cacheBuster);

// map a repo path under public/ to the app-local route:
const local = resolveLocal("public/image.jpg"); // "/image.jpg"
```

`content: null` in a `CommitFile` deletes the file. Base64 data URLs
(`data:<type>;base64,...`) are stored as binary, anything else as UTF-8 text.

### `useDeploy()`

Tracks CI/CD deployment status (e.g. Netlify) by polling the combined commit
status of the branch tip.

```tsx
const { deployState, errorMessage, startTracking, resetTracking } = useDeploy();
// deployState: 'IDLE' | 'WAITING_FOR_TRIGGER' | 'BUILDING' | 'READY' | 'ERROR'
```

## Utility Functions

- `compressImage(file, maxWidth = 1800, quality = 0.8)` — compresses and
  resizes browser `File` blobs via canvas (always emits JPEG).
- `fileToBase64(file)` — converts a file into a base64 data-URL string.

## Project Structure

```
src/
  index.ts              # public entry; re-exports everything below
  types.ts              # GitHubUser, TreeEntry, CommitFile, ClientConfig
  core/
    auth.ts             # localStorage token/user persistence + OAuth popup flow
    client.ts           # GitHub REST: getUser, getFileContent, batchCommit
    netlify.ts          # getLatestCommitStatus (combined status polling)
    images.ts           # compressImage, fileToBase64
    utils.ts            # getCdnUrl (jsDelivr), getLocalUrl (public/ -> /)
  react/
    provider.tsx        # GitHubProvider context (holds ClientConfig and the login)
    authState.ts        # OAuth state, token validation, login/logout
    useAuth.ts          # the provider's login
    useGitHub.ts        # readFile, commitFiles, resolveUrl, resolveLocal
    useDeploy.ts        # deploy tracking state machine
```

## Stack

TypeScript, React 19, Vite 7 (library mode, dual CJS/ESM + `.d.ts` via
`vite-plugin-dts`), Bun as package manager. Runtime deps: `react`,
`react-dom`, `@tanstack/react-query` (declared but not yet imported by `src/`).

## Build

```bash
bun install
bun run build   # vite build -> dist/
bun run test    # bun's built-in runner, covers src/core
```

## Further Reading

- `AGENT.md` — original integration notes from the library author.
- `AGENTS.md` — contributor/agent guide: commands, architecture, gotchas.
- `architectural-diary/` — how and why the library took its present shape.
- `prompt.md` — one-shot prompt to recreate this library from scratch.
