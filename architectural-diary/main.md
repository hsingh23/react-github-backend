# Architectural Diary — react-github-backend

Narrative history of how this library took its present shape. The repository
has two commits, both from 2026-02-25; commit messages were rewritten on
2026-09-08 (messages only, see `CHANGELOG.md`), so hashes below are
post-rewrite.

## Timeline

### 2026-02-25 — Birth as a standalone package (`8768012`)

The entire library landed in one initial commit: 18 files, ~1,350 lines.
Nothing here was written from scratch as a library, though — the tell is in
the original README, which instructed `npm install ./libs/react-github-backend`.
This package was **extracted from a parent application** (the
buy-japanese-cars project, where it served as the `libs/react-github-backend`
workspace package backing the app's GitHub-as-CMS behavior). The extraction
kept the code intact and added standalone packaging: `package.json` with
`exports`, Vite library-mode build, TypeScript config, README, and `AGENT.md`
integration notes. No code in this repository references the parent project;
the relationship lives only in that one historical install line.

The design commitments made in that first commit are recorded as decisions:

- [001 — Extract into a standalone, consumer-agnostic package](decisions/001-extract-into-standalone-package.md)
- [002 — Commit through the Git Data REST API, not a git client](decisions/002-git-data-api-direct-commits.md)
- [003 — OAuth via the mavo.io bridge with localStorage persistence](decisions/003-oauth-bridge-and-localstorage.md)
- [004 — Push work to the browser: image compression, CDN URLs, deploy polling](decisions/004-client-side-heavy-lifting.md)

### 2026-02-25 — Publishing hygiene (`5a02868`)

A same-day docs commit replaced the local-path install instruction with
`bun install react-github-backend` — the moment the library became a
published, registry-installable package rather than an in-tree workspace lib
— and annotated the optional `ClientConfig` fields in the README example.

### 2026-09-08 — Documentation pass

Messages-only history rewrite (conventional commits) plus this documentation
set: README, AGENTS.md, CHANGELOG, diary, and `prompt.md`. No source changes.

## Shape of the code today

Two clean layers: `src/core/` (framework-free `fetch` calls and storage
logic) and `src/react/` (context provider + three hooks: `useAuth`,
`useGitHub`, `useDeploy`). Everything re-exports flat from `src/index.ts`.
The one rough edge worth tracking: `@tanstack/react-query` is declared as a
dependency but unused — likely groundwork for a caching layer that never
landed before the extraction.
