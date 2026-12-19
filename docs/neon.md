# Postgres environments

Kata uses its existing Drizzle schema, Postgres.js driver, and Better Auth server.
Only the Postgres service is needed in Neon. The application still runs on Vercel.

## Local development

Keep your local Postgres connection in the root `.env`:

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/kata"
DATABASE_URL_UNPOOLED=""
```

Run `pnpm db:migrate`, then `pnpm dev`.

## Neon configuration

`neon.ts` declares the cloud services. To authenticate, run
`npx neon@latest login` yourself and complete the browser sign-in.

Link the existing project without replacing your local database settings:

```sh
npx neon@latest link -y --org-id org-dawn-term-45490113 --project-id holy-butterfly-35141407 --branch production --no-env-pull
npx neon@latest env pull --service postgres --file .env.neon
```

`.env.neon` is ignored by Git. It holds the pooled `DATABASE_URL` and direct
`DATABASE_URL_UNPOOLED` for the linked Neon database. Keep both private.
The app uses the pooled URL; Drizzle migrations prefer the direct URL.

Review `npx neon@latest config plan` before applying any service changes with
`npx neon@latest deploy`. The `envFiles` setting in `neon.ts` makes deploy write
cloud variables to `.env.neon`, preserving your local `.env`.

To apply the checked-in migrations to the Neon database explicitly:

```sh
DOTENV_CONFIG_PATH=.env.neon pnpm db:migrate
```

## Vercel

Set the Neon pooled URL as `DATABASE_URL` in Kata's Vercel project settings.
Set `DATABASE_URL_UNPOOLED` to the direct URL if migrations run in that environment.
Set the app's authentication variables separately: `ORIGIN`,
`BETTER_AUTH_SECRET`, GitHub OAuth credentials, and `SMTP_URL` / `MAIL_FROM`.
Use your hosted HTTPS origin and a separate generated authentication secret.
Redeploy after changing Vercel environment variables.

Vercel does not read your local `.env.neon` file. Do not commit environment
files or database connection strings.

## Installed agent tooling

The project includes the official `neon` and `neon-postgres` skills under
`.agents/skills`, pinned by `skills-lock.json`. Machine-specific MCP configuration
in `.codex/` and `.mcp.json` stays local and is ignored by Git. To install the
project-scoped Neon MCP entry on another machine:

```sh
npx neon@latest mcp --agent codex --project --oauth --project-id YOUR_NEON_PROJECT_ID
```

This stores only the OAuth server URL, without an API key. Existing Kata MCP
settings in `.mcp.json` are unchanged.
Reload Codex if the Neon server is not yet listed, and complete its OAuth
sign-in when prompted. CLI login and MCP OAuth are separate connections.

## Setup verification

The Postgres-only deployment reported:

```text
No changes — branch production already matches the policy.
Utilized services: Postgres
Pulled 5 Neon variables into .env.neon
```

`npm run build` completed successfully (`✓ built`, adapter `✔ done`).
`pnpm check` reported `svelte-check found 0 errors and 0 warnings`.

The checked-in migration was applied first to a temporary branch. The existing
`tests/projects.integration.ts` suite ran against that branch's pooled Neon URL:

```text
Passed: tenant isolation, concurrent edits, deletion safety, imports, retries, scoped keys and revocation.
```

A temporary Kata instance used that branch for real HTTP requests through
Better Auth and the project API. Email verification used the development mail
log, with SMTP disabled for the test:

```text
Passed Neon HTTP E2E: signup, email verification, signin, default/new projects, icon save/read, revision, key access/revocation, anonymous isolation and signout.
```

An isolated Chromium check also loaded the guest editor with HTTP 200 and no
page errors, and confirmed anonymous project access returned HTTP 401. The
first cloud HTTP attempt was blocked by Vite's single-dev-server lock; stopping
the earlier test server resolved it, and the rerun passed.

The migration was then applied to production. A read-only schema check through
the production pooled URL confirmed all 12 auth/project tables. The temporary
test branch and test servers were removed afterward.

This verifies database and auth/project API connectivity. It does not verify
GitHub OAuth, real SMTP delivery, the new MCP OAuth session, or a hosted Vercel
deployment. Vercel environment variables must still be configured separately.
