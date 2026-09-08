# Changelog

All notable changes to `react-github-backend` are documented here, newest first.

> **History-rewrite note (2026-09-08):** commit messages in this repository were
> rewritten (messages only — file trees, authors, and dates are unchanged) via
> `git filter-branch --msg-filter` to conform to conventional-commit style.
> Commits made before 2026-09-08 have new hashes; old hashes no longer resolve.
> Backup of the pre-rewrite history: local branch `backup/pre-docs-20260908`
> (not pushed). Docs in this repo reference the post-rewrite hashes.

## 2026-02-25 — `5a02868` — docs(readme): install from registry and mark optional config fields

- Replace the local-path install example (`npm install ./libs/...`) with
  `bun install react-github-backend`, now that the package is published.
- Annotate `githubClientId` and `branch` as optional in the `GitHubProvider`
  config example.

## 2026-02-25 — `8768012` — feat: add react-github-backend GitHub-CMS hooks library

- Add a React hooks library that uses a GitHub repo as a serverless CMS
  backend: `GitHubProvider` context, OAuth popup auth via the `auth.mavo.io`
  bridge, atomic Git data commits over the REST API (blobs -> tree -> commit
  -> ref), client-side image compression, commit-status deploy polling, and
  jsDelivr/local URL helpers.
- Scaffold with Vite + TypeScript for dual CJS/ESM output and document usage
  and internal architecture in `README.md` and `AGENT.md`.
- This is the initial extraction of the library into its own repository; the
  pre-publish README pointed at `./libs/react-github-backend`, the path this
  package occupied inside its original parent project.
