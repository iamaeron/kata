# Project MCP connections

Connect to Kata using a project URL and an access key. The client needs no local
Kata folder, Node process, or checkout when using the hosted endpoint.

## Connect an AI client

Open the desired project and select **Connect MCP**. The dashboard project menu
also has this action. Copy the MCP URL and generate a named key. The full key
is shown once, so copy it before closing the dialog.

Configure your client for Streamable HTTP with:

```text
URL: https://YOUR_KATA_APP/api/mcp/YOUR_PROJECT_ID
Authorization: Bearer YOUR_PROJECT_ACCESS_KEY
```

Keep the key in the Authorization header, not in the URL. Select a client in
the dialog to copy its complete remote configuration. The copied configuration
includes the key and must stay private. View configuration remains masked until
you choose to show the key.

Existing keys continue to work with the hosted URL. If you have lost the raw
key, revoke it and generate a replacement. Copying the URL does not require
generating another key.

Example OpenCode v2 configuration:

```json
{
	"$schema": "https://opencode.ai/config.json",
	"mcp": {
		"servers": {
			"kata-YOUR_PROJECT_ID": {
				"type": "remote",
				"url": "https://YOUR_KATA_APP/api/mcp/YOUR_PROJECT_ID",
				"oauth": false,
				"headers": {
					"Authorization": "Bearer YOUR_PROJECT_ACCESS_KEY"
				}
			}
		}
	}
}
```

OpenCode v1 uses the server entry directly under `mcp`; v2 uses `mcp.servers`.
The dialog supports both, Cursor/HTTP-client JSON, and Codex TOML. Key-based
OpenCode connections use `oauth: false`. See the
[OpenCode MCP documentation](https://opencode.ai/docs/mcp-servers/).

Example Codex configuration:

```toml
[mcp_servers."kata-YOUR_PROJECT_ID"]
url = "https://YOUR_KATA_APP/api/mcp/YOUR_PROJECT_ID"
http_headers = { Authorization = "Bearer YOUR_PROJECT_ACCESS_KEY" }
```

Use `list_icons` first to confirm the connected project name and ID. Use a
separate named connection for each project. Tool arguments cannot switch the
connection's project.

## Permissions and keys

Every hosted MCP request requires a valid project key, including initialization
and tool discovery. A browser login cookie alone does not grant MCP access.
Only the signed-in, verified owner can create, list, or revoke project keys.
A key grants icon read/write access to its project, including deleting icons;
it cannot manage keys, list other projects, or delete the project itself.

The database stores a key hash and display prefix, not the raw key. Newly
issued keys are kept only in UI memory and are masked by default. They are not
saved in browser storage or printed in MCP responses. Keys expire after 90
days. Revoking a key blocks future HTTP requests from existing clients.
Project deletion also blocks access. Revocation does not log out the owner.

Project URLs never include the access key. Untrusted hosts and Origin headers
are rejected. Accepted hosts come from `ORIGIN` / `BETTER_AUTH_URL` and Vercel's
public deployment host variables; loopback aliases on the configured local
port are supported. Keep these environment settings accurate for the instance.
Local MCP config files are ignored by Git.

## Hosting and exports

The `/api/mcp/[projectId]` endpoint uses the SDK's stateless Streamable HTTP
transport with JSON responses. Each request is authenticated and bound to its
project independently, so separate users and project connections share no
in-memory session. GET/SSE streams and session deletion are not needed and
return HTTP 405 after authentication. POST bodies are limited to 2 MB.

Hosted exports return SVG, Svelte, TSX, or sprite content in the tool response.
They neither expose nor accept `outputPath` and cannot write to the server's
filesystem. Save the returned content using your AI client's own local tools.

The existing four-second editor revision polling still picks up icon changes
while visible. The remote MCP endpoint adds no persistent SSE connection or
paid realtime service.

## Concurrent edits and failures

Each mutation reads the current project and submits only changed icons with
their expected revisions. Conflicting edits preserve both versions in a
labeled conflict copy. Inspect the reported conflict IDs before repeating a
mutation. If a remote response is lost, inspect the current icon before
repeating a non-idempotent edit such as a nudge.

## Optional existing stdio connections

Existing stdio configs remain supported. This advanced mode needs a local
checkout, `pnpm install`, and these client environment variables:

| Variable           | Purpose                                                      |
| ------------------ | ------------------------------------------------------------ |
| `KATA_API_URL`     | App origin, without a path, query, credentials, or fragment. |
| `KATA_PROJECT_ID`  | Project selected in Connect MCP.                             |
| `KATA_PROJECT_KEY` | Access key for that project.                                 |
| `KATA_WORKSPACE`   | Optional base directory for local file exports.              |

Launch with `pnpm --silent --dir /absolute/path/to/kata mcp`. This bridge uses
the same authoring tools and authenticated project API. It retains a pending
operation ID for safe retries during transient save failures. Optional local
file exports still work in stdio mode. No mode falls back to SQLite.

## Troubleshooting

- Use the URL from the same Kata instance where you generated the key. Local
  and hosted databases are separate. Keep `pnpm dev` running for localhost URLs.
- Use HTTPS for hosted connections. Keep keys out of query strings and source
  control. No PostgreSQL credentials belong in MCP settings.
- For an expired or revoked key, generate a replacement and update the client.
- For a wrong-project error, pair the URL and key from the same project.
- If a preview requires Vercel sign-in, use the public production deployment
  or configure deployment access separately.
- If tools still use SQLite, restart the old MCP process or replace its entry
  with the generated remote configuration.

## Verification

`pnpm check` includes the MCP sources. `pnpm test` covers project binding,
client configs, per-icon writes, conflicts, hosted file-export denial, and
stdio compatibility. HTTP integration checks use a disposable database and a
real Streamable HTTP SDK client, paired with the browser key-generation UI.
They verify icon creation/update in the editor, wrong-project denial, key-only
authentication, revocation, request limits, and isolated concurrent connections.
No real user project is mutated by these tests.

Run the saved HTTP checks against an isolated app/database with:

```sh
KATA_TEST_DATABASE_URL=postgres://YOUR_TEST_DATABASE KATA_TEST_BASE_URL=http://127.0.0.1:5186 pnpm exec tsx tests/mcp-http.integration.ts
```

### Editable groups

`group_shapes` accepts an icon, optional variant, `shapeIds` for at least two top-level layers, and an optional group name. `ungroup_shape` restores a top-level group’s children. Both preserve child IDs.

A `group` shape has a nonempty `children` array and preserves child paint order. Use groups as subtract bases or cutters in `set_shapes`; overlapping child geometry is combined as a union. Subtract shapes still need at least two children, with the first child as the base.

### Icon activity

MCP mutations record project-scoped activity in PostgreSQL. The editor receives it through its existing four-second revision poll, including when the icon revision has not changed yet. Completed activity stays available for twelve seconds so fast operations still appear. Creating/updating skeletons reveal the saved icon with a dither animation; reduced-motion preferences skip the animation. Failed operations clear their loaders, and abandoned activity expires after two minutes. Activity never inserts placeholder icons into the saved collection.

Apply migrations with `pnpm db:migrate` before using this feature. Activity integration checks create and clean up disposable projects in the configured test database:

```sh
KATA_TEST_DATABASE_URL=postgres://YOUR_TEST_DATABASE KATA_TEST_BASE_URL=http://127.0.0.1:5186 pnpm exec tsx tests/mcp-activity.integration.ts
```
