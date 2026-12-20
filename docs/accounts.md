# Accounts and projects

The editor at `/` remains public and saves its collection in this browser.
Accounts have separate, private cloud projects available at `/dashboard`.

## Sign in and recovery

- `/signup`: create an email/password account, then verify the email link.
- `/login`: email/password or GitHub when its credentials are configured.
- `/verify-email`: resend a verification link.
- `/forgot-password` and `/reset-password`: request and use a password reset link.

Set `ORIGIN` (or `BETTER_AUTH_URL`), `BETTER_AUTH_SECRET`, and `DATABASE_URL` in
`.env` for development and in Vercel's environment settings for hosting. The
base URL must match the origin you actually open. See `.env.example` for the
full variable list and `docs/neon.md` for database configuration.

Without `SMTP_URL` and `MAIL_FROM`, development emails are printed in the
terminal running `pnpm dev`. The verification and recovery screens explain
this in development. Hosted email signup requires working SMTP delivery.

To enable GitHub sign-in, set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` and
register this callback on your GitHub OAuth app:

```text
https://YOUR_APP_ORIGIN/api/auth/callback/github
```

For local development, use the local origin and port instead. The GitHub
button appears only when the provider is configured. Session tokens are kept
in HTTP-only cookies; the UI does not put them in browser storage.

## Dashboard

Signed-in, verified users get a default private project. They can create and
open additional named projects, search and sort the project list, and log out.

Use a project's three-dot menu to delete it, then confirm. Deletion removes
its icons and access keys, including recovery snapshots. The default project
can also be deleted and will not return on reload. Browser-local icons remain
untouched.

If browser-local icons exist, the dashboard offers to copy them to an existing
project or a new named project. JSON files support the same destination choices.
Imports use fresh IDs and append to existing projects. The original browser
collection remains intact. A retried import reuses its operation ID.

## Project editor

Opening a project uses the existing editor with that project's icons. Empty
projects start with a create-icon action. Edits autosave after a short pause
and after dragging finishes. Project caches are scoped to both account and
project, separate from the public editor's `glyphbench` storage.

Failed saves retain the pending write in the scoped browser cache. Retrying or
reopening the same project resumes that operation. Concurrent edits preserve
both versions, with a labeled conflict copy when needed. Icon reordering is
saved without discarding concurrent additions.

The editor checks the project revision every four seconds while visible and
fetches icons only when the revision changes. Polling stops when the editor
unmounts or project access ends. Hidden tabs pause polling. Navigating away
attempts to flush pending edits; the browser warns before unloading unsaved work.

The old shared SQLite `/api/icons` connection is not used by these screens.
Use **Connect MCP** to generate and revoke project-scoped access keys and copy
your project’s MCP URL or a remote client config. Connect using the URL and
access key; no local folder is needed. See [MCP setup](mcp.md).

## Verification

Run `pnpm check`, `pnpm test`, and `pnpm build`. For database integration checks,
use an isolated, migrated PostgreSQL database:

```sh
KATA_TEST_DATABASE_URL=postgres://YOUR_TEST_DATABASE pnpm exec tsx tests/projects.integration.ts
```

Browser checks performed during implementation cover signup and verification,
login errors, logout, password reset, both project creation and local import,
autosave/reload, mobile layout, concurrent edits, failed-save recovery, and
polling pause/cleanup. Real GitHub OAuth and production SMTP require credentials
and provider setup and were not exercised by these development tests.
