# 004 — Push work to the browser: image compression, CDN URLs, deploy polling

**Date:** 2026-02-25 (initial commit `8768012`)
**Status:** accepted

## Context

A CMS over GitHub has no server to resize uploads, no CDN layer of its own,
and no webhook channel to tell the UI when Netlify/Vercel finished building.
Every one of those gaps has a browser-side answer.

## Decision

Three related choices, all in `src/core/`:

1. **Compress before upload** — `compressImage()` draws the file onto a
   canvas capped at `maxWidth` (default 1800 px) and re-encodes to JPEG at
   `quality` (default 0.8); `fileToBase64()` then produces the data-URL that
   `batchCommit` detects and stores as a base64 blob. Non-images and
   non-browser environments pass through untouched.
2. **CDN-backed asset URLs** — `resolveUrl()` maps repo paths to
   `cdn.jsdelivr.net/gh/<owner>/<repo>@<branch>/<path>` with an optional
   cache-buster, so freshly committed images are readable at a fast edge URL
   without waiting for a site deploy; `resolveLocal()` maps `public/...`
   repo paths to the app's own `/...` routes for the opposite case.
3. **Poll for deploy readiness** — `useDeploy()` + `getLatestCommitStatus()`
   read the combined commit status of the branch tip every 1.5 s. Any
   `pending` means `BUILDING`; `success` -> `READY`; `failure`/`error` ->
   `ERROR`; 60 failed attempts (~90 s) time out. This substitutes for the
   webhook the library doesn't have.

## Consequences

- Uploads stay small; the GitHub API's blob limits are rarely hit.
- jsDelivr gives cache headers a CDN can respect, with the cache-buster
  escape hatch after re-commits.
- Polling is simple but blunt: any pending context counts as the deploy
  (even a non-Netlify CI check), and the timeout comment ("60 seconds,
  1 poll/sec") disagrees with the actual 1.5 s interval — behavior wins.
- All three helpers degrade safely outside a browser (`typeof window`
  guards), keeping the package importable in SSR/Node entry points.
