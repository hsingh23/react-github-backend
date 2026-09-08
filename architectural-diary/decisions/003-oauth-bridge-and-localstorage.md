# 003 — OAuth via the mavo.io bridge with localStorage persistence

**Date:** 2026-02-25 (initial commit `8ea1b6c`, now `8768012`)
**Status:** accepted

## Context

A browser-only app cannot complete a GitHub OAuth code exchange safely: the
client secret must never ship to the browser, and standing up a token
exchange server defeats the "no backend" premise of the library. GitHub Apps
also demand redirect handling that SPA routing makes awkward.

## Decision

Borrow Mavo's public auth bridge. `loginWithGitHub()` (`src/core/auth.ts`)
opens a centered popup to `github.com/login/oauth/authorize` with:

- `redirect_uri` = the bridge (default `https://auth.mavo.io`, overridable
  via `ClientConfig.authServer`),
- `client_id` = caller-provided, with a built-in fallback client id,
- `scope=repo`,
- `state` = JSON `{ url: window.location.origin, backend: "Github" }` so the
  bridge knows where to post the result back.

The bridge completes the code-for-token exchange and returns the token to
the opener via `postMessage` (origin-checked against the auth server). The
token and user object persist in `localStorage`
(`rgb_github_token` / `rgb_github_user`); `useAuth` revalidates the stored
token with `GET /user` on mount and clears it on 401. Popup-blocked,
user-closed, and 2-minute-timeout failure modes are all handled.

## Consequences

- Passwordless GitHub login with zero server-side code for consumers.
- Trust is placed in a third-party bridge (mavo.io) — deployments that don't
  accept that must run their own bridge and pass `authServer`.
- localStorage (not cookies) is deliberate: the bridge communicates via
  popup + `postMessage`, and `AGENT.md` warns future maintainers not to
  switch storage mechanisms casually. Tokens are as exposed as any
  localStorage credential — acceptable for CMS-scope `repo` tokens, worth
  remembering for higher privilege use.
