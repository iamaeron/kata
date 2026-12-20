# Project MCP connections

Each Kata MCP process is bound to one private project and one access key.
The server runs locally over stdio and calls the Kata app's authenticated HTTP
API. The app can run locally or on Vercel; no separate realtime service is needed.

## Connect an AI client

Open the desired project and select **Connect MCP**. The dashboard project menu
also has this action. Generate a key with a recognizable name, such as
“OpenCode laptop”. The full key is shown once. Copy it before closing the dialog.

Select the client format and enter the absolute path to your Kata checkout on
the machine running the AI client. That checkout needs `pnpm install` first.
Copy the generated configuration into the client's local settings and restart
its Kata connection. The configuration includes the key, so keep it private.
You can leave View configuration masked while copying the complete config.

The dialog supports OpenCode v1 and v2, Cursor/Claude Desktop JSON, and Codex
TOML. OpenCode v2 uses `mcp.servers`; v1 uses `mcp` directly. Select the version
installed on your machine. See the [OpenCode MCP documentation](https://opencode.ai/docs/mcp-servers/).

Example OpenCode v2 configuration:

```json
{
	"$schema": "https://opencode.ai/config.json",
	"mcp": {
		"servers": {
			"kata-YOUR_PROJECT_ID": {
				"type": "local",
				"command": ["pnpm", "--silent", "--dir", "/absolute/path/to/kata", "mcp"],
				"environment": {
					"KATA_API_URL": "https://YOUR_KATA_APP",
					"KATA_PROJECT_ID": "YOUR_PROJECT_ID",
					"KATA_PROJECT_KEY": "YOUR_PROJECT_ACCESS_KEY"
				}
			}
		}
	}
}
```

Use `list_icons` first. It returns the connected project name and ID, plus its
icons. Configure a separate named MCP connection for each project; tool
arguments cannot switch the server's project.

## Environment variables

| Variable           | Purpose                                                           |
| ------------------ | ----------------------------------------------------------------- |
| `KATA_API_URL`     | Kata app origin, without a path, query, credentials, or fragment. |
| `KATA_PROJECT_ID`  | Project selected in Connect MCP.                                  |
| `KATA_PROJECT_KEY` | Access key generated for that same project.                       |
| `KATA_WORKSPACE`   | Optional base directory for local file exports.                   |

Use HTTPS for hosted apps. HTTP is accepted only for localhost/loopback. For
local development, keep `pnpm dev` running and use its actual origin and port.
The local and hosted databases are separate; generate a key on the instance
you intend to connect to. No PostgreSQL credentials belong in MCP settings.

The server has no SQLite fallback and does not read `KATA_ICONS_DB` or
`KATA_ICONS_FILE`. Existing local SQLite files remain backups only. An old MCP
configuration without project credentials now reports how to configure them.

## Permissions and keys

Only the signed-in, verified project owner can create, list, or revoke keys.
A project key grants icon read/write access to its project, including deleting
icons. It cannot list other projects, manage keys, or delete the project.
Cross-project requests are rejected even when the configured project ID changes.

The database stores a key hash and display prefix, not the raw key. The UI keeps
a newly generated key only in memory, and masks it by default. Keys and copied
configs are not saved to browser storage or printed in MCP responses. Project
keys expire after 90 days; generate a replacement and revoke the old one when
rotating a connection. Revocation and project deletion block future requests,
including requests from existing MCP processes.

Use **Revoke** beside a key and confirm. Lost keys cannot be retrieved: revoke
them and generate a replacement. Local `.mcp.json`, `.codex/`, OpenCode config,
Cursor MCP config, and VS Code MCP config are ignored by Git.

## Editing and conflicts

Each mutation reads the current project, then submits only changed icons with
their expected revisions. Independent edits to different icons are preserved.
If the same icon changes concurrently, the API preserves both versions in a
labeled conflict copy. MCP reports the conflict IDs and asks the AI to inspect
both versions instead of automatically repeating its edit.

Transient save failures retry with the same operation ID and payload. If a
response remains uncertain, the running bridge retains that operation and
settles it before its next read or write. This avoids duplicating an edit when
a response is lost. If the MCP process is restarted after an uncertain save,
inspect the project before asking the AI to repeat the operation.

The editor's existing four-second revision polling picks up MCP changes while
the tab is visible. It pauses when hidden and stops on logout, revocation of
project access, navigation, or project deletion. Revoking an MCP key does not
revoke the owner's browser session. Browser-local guest icons stay separate.

## Troubleshooting

- Missing configuration: set all three `KATA_*` connection variables in the MCP
  client, using the config generated by the selected project.
- Wrong project: use a key and project ID from the same Connect MCP dialog.
- Expired/revoked key: generate a new key and update the client's configuration.
- Cannot reach Kata: check the origin, local dev server, or Vercel deployment
  access restrictions. HTTP redirects are not followed with the key.
- Cannot copy: allow clipboard access, or show the key/config and copy manually.
- Tools still use SQLite: restart the client's old Kata MCP process with the new
  configuration and current checkout.

## Verification

`pnpm check` includes the MCP source. `pnpm test` covers connection validation,
project identity, per-icon writes, retry idempotency, conflicts, revocation
errors, last-icon deletion, and client config formats. Database integration
checks use `tests/projects.integration.ts` with an isolated migrated database.

Implementation testing also launches a real MCP SDK client over stdio with a
key generated in the browser. It creates/updates an icon, observes the change
in the project editor, checks cross-project denial, preserves a concurrent
browser edit, and verifies live revocation. No real user project is mutated by
these tests.
