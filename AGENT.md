# Agent Documentation: react-github-backend

If you are an AI assistant integrating or modifying this standalone library, please take note of the internal architecture and design constraints:

## Architecture
1. **Context Initialization (`src/react/provider.tsx`)**: 
   - A single top-level `Context` keeps the user token and initialized configs.
   - Using the library mandates the presence of this context scope.
2. **Persistence (`src/core/auth.ts`)**: 
   - Tokens are stored locally. Do not replace this with cookie storage because the `auth.mavo.io` bridge expects standard token popup communications.
3. **Internal `API` wrapper (`src/core/client.ts`)**: 
   - We bypass standard git procedures and directly commit file blobs through GitHub's v3 REST endpoint to avoid merge conflicts and avoid keeping local `.git` copies. 
   - `batchCommit`: Creates new blobs -> creates a new tree -> creates a new commit -> updates the remote branch ref. All operations atomic.

## Typical Integration Hurdles
- **Asset path resolution**: Statically hosted images on GitHub require relative path decoding if being served from `raw.githubusercontent` or within the app's `public/` directory framework. Ensure usage of `resolveLocal()` when converting repo blobs into reachable UI endpoints.
- **Tree-Shaking**: This library uses Vite with rollup config to emit standard CommonJS and module ESM definitions natively. 

## Dependency Note
Do NOT install heavy Git clients (like `isomorphic-git`). This library strictly uses native node `fetch` pointing towards api.github.com to minimize dependencies.
