# 002 — Commit through the Git Data REST API, not a git client

**Date:** 2026-02-25 (initial commit `8768012`)
**Status:** accepted; core invariant of the library

## Context

Writing content to GitHub from a browser needs a commit. The obvious
options were a browser git implementation (`isomorphic-git` and friends) or
treating the repository as a data store addressed over HTTP. A git client
would drag in large bundles, want a local `.git` clone to synchronize, and
surface merge conflicts to UI code that has no business resolving them.

## Decision

Use GitHub's v3 **Git Data API** directly with native `fetch` —
`batchCommit()` in `src/core/client.ts` performs the canonical four-step
write:

1. `GET /git/refs/heads/<branch>` — latest commit sha.
2. `POST /git/blobs` per file — content as `utf-8`, or `base64` when the
   string is a `data:` URL; `content: null` means "delete this path".
3. `POST /git/trees` with `base_tree` = the branch's current tree, entries
   replacing only touched paths.
4. `POST /git/commits` (parent = branch tip), then
   `PATCH /git/refs/heads/<branch>` to fast-forward the ref.

Reads go through the contents API (`getFileContent`, with `If-None-Match: ""`
to defeat caching). `AGENT.md` states the rule explicitly: never install
heavy git clients.

## Consequences

- Multi-file writes are atomic and conflict-free from the client's
  perspective; there is no working copy to keep in sync.
- Zero heavyweight dependencies; the whole library is `fetch` + React.
- The trade-off: no pull/merge semantics. If the branch moves between step 1
  and the ref PATCH, the ref update fails and the caller retries — an
  acceptable race window for a CMS with a single editorial user.
- Blob-per-file is sequential (a for-loop of awaited posts); fine for CMS
  batches, would need parallelism for large uploads.
