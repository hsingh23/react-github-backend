# 001 — Extract into a standalone, consumer-agnostic package

**Date:** 2026-02-25 (initial commit `8768012`)
**Status:** accepted

## Context

The GitHub-as-CMS hooks originally lived inside an application repository as
a workspace package at `libs/react-github-backend` (the original README
install line was `npm install ./libs/react-github-backend`). The app relied
on it for OAuth login, content reads/writes, image uploads, and deploy
status. Keeping it embedded meant no independent versioning and copy-paste
reuse in the next project.

## Decision

Extract the package wholesale into its own repository, `react-github-backend`,
changing packaging but not code:

- Standalone `package.json` with dual `exports` (ESM/CJS) and `.d.ts`.
- Vite 7 library mode + `vite-plugin-dts` for the build instead of the app's
  bundler config.
- Carry `README.md` (usage) and `AGENT.md` (integration constraints) as
  first-class docs.

## Consequences

- The library is registry-installable (`5a02868` later fixed the README to
  say `bun install react-github-backend`) and reusable by any React app.
- No code coupling remains to the parent project; the extraction is visible
  only in git history (the old install line in the README diff).
- `"type": "commonjs"` in `package.json` survives from the extraction —
  harmless because Vite controls the output formats, but confusing to read.
- `@tanstack/react-query` came along as a dependency even though `src/`
  never imports it — the parent app's caching habits did not follow the code.
