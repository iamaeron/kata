# Client data cache

TanStack Svelte Query owns the project list (dashboard and quick switcher) and project access-key metadata. Both stay fresh for 60 seconds and unused entries are collected after 10 minutes. Reopening a fresh menu/dialog reuses its list; opening a stale one refreshes it. Requests do not refresh just because the window receives focus. Concurrent consumers share the same query.

The dashboard seeds the list from its authenticated server load, so hydration and opening the switcher do not make another list request. Newer server loads can update that cache. Query functions consume cancellation signals. Transient GET failures retry once; HTTP 4xx responses do not retry automatically.

Project creation, deletion, JSON import, key generation and key revocation use mutations. Successful writes invalidate their corresponding lists. Project deletion also removes its key metadata. Mutations never retry automatically, preventing duplicate projects or keys after ambiguous network failures.

Each signed-in user has a separate in-memory QueryClient. Changing users unmounts and clears the old client; logout also explicitly clears it. Nothing is persisted to localStorage. Keys include both user and project IDs. Key metadata excludes the one-time secret; generation returns only an ID to the mutation cache, while the secret lives in dialog state and is cleared on close.

Icon snapshots, autosave and MCP polling remain in ProjectWorkspace because its revisions, pending operation IDs, conflict copies and browser recovery have different consistency requirements. Better Auth continues to manage authentication. No extra hosting service is required.

## Verification

`pnpm check`, `pnpm test`, and `pnpm build` cover static checks and the existing regression suite.

The optional `tests/query-cache.integration.ts` browser regression uses the local database and a running dev server. Set `KATA_TEST_BASE_URL`, `KATA_PLAYWRIGHT_MODULE` (an installed Playwright module), and optionally `KATA_CHROMIUM_PATH`, then run it with `pnpm exec tsx tests/query-cache.integration.ts`. It creates a disposable account and deletes it in `finally`.

## Server rendering

`vite.config.ts` explicitly includes `@tanstack/svelte-query` in `ssr.noExternal`. The package exports raw Svelte components and rune modules; Node cannot import those directly. Vite must compile them for both development SSR and the production server bundle. A running dev process that had not incorporated the new dependency failed with `ERR_UNKNOWN_FILE_EXTENSION` for `HydrationBoundary.svelte`. The subsequent `header_already_set` error occurred during the failed page’s error rendering.

The browser regression asserts HTTP 200 and project names in the initial dashboard HTML before checking client interactions. Run it against a production preview as well as development when changing SSR dependencies. The preview server’s `BETTER_AUTH_URL` must match `KATA_TEST_BASE_URL` so authentication handlers use the correct origin.
