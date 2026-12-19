# sv

Everything you need to build a Svelte project, powered by [`sv`](https://github.com/sveltejs/cli).

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```sh
# create a new project
npx sv create my-app
```

To recreate this project with the same configuration:

```sh
# recreate this project
pnpm dlx sv@1.10.0 create --template minimal --types ts --add tailwindcss="plugins:none" prettier --install pnpm kata
```

## Adding features

Add features to your project with `sv add`:

```sh
npx sv add
```

For example, to add Tailwind CSS:

```sh
npx sv add tailwindcss
```

## Developing

For local Postgres, Neon, and Vercel database configuration, see
[Postgres environments](docs/neon.md).
For login, signup, recovery, and the project dashboard, see
[Accounts and projects](docs/accounts.md).

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```sh
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

## Building

To create a production version of your app:

```sh
npm run build
```

You can preview the production build with `npm run preview`.

> To deploy your app, you may need to install an [adapter](https://svelte.dev/docs/kit/adapters) for your target environment.

## MCP server (AI icon authoring)

Kata includes a stdio [Model Context Protocol](https://modelcontextprotocol.io) server that lets an AI list, create, edit and export icons in the shared icon store.

```sh
pnpm mcp
```

Add it to your MCP client (Claude Desktop, Cursor, opencode, etc.) with the absolute path to this repo:

```json
{
	"mcpServers": {
		"kata": {
			"command": "pnpm",
			"args": ["--dir", "/absolute/path/to/kata", "mcp"]
		}
	}
}
```

Optional environment variables:

- `KATA_ICONS_DB` — path to the SQLite icon database. Defaults to `.kata/icons.db` in this repo.
- `KATA_ICONS_FILE` — legacy JSON file imported once when the SQLite database is first created. Defaults to `.kata/icons.json`.
- `KATA_WORKSPACE` — base directory for relative `outputPath` values in export tools. Defaults to the server's working directory.

The icon store uses SQLite in WAL mode with transactional compare-and-swap writes, so the editor and MCP server can write safely from separate processes. Stale saves return a `409` conflict with the latest store, which the editor three-way merges before retrying. The last 100 store snapshots are kept in the `snapshots` table for recovery.

### Tools

- `list_icons` / `get_icon` — inspect the store, full icon JSON, rendered SVG and bounds warnings.
- `create_icon` — create an icon in one call with `shapes` or multiple `variants` (supports `overwrite: true`).
- `update_icon` / `delete_icon` — rename, resize (16/24/32 canvas, scales shapes) or delete.
- `set_shapes` — replace or append shapes on a variant (the main drawing tool).
- `update_shape` / `delete_shape` — patch a shape (including `dx`/`dy` nudges) or delete it.
- `add_variant` — derive `copy`, `bold`, `light`, `filled` or `duotone` variants.
- `rename_variant` / `delete_variant` — manage variants.
- `export_icon` — render `svg`, `svelte` or `tsx`, and optionally write to `outputPath`.
- `export_sprite` — render an SVG symbol sprite for one or all icons.

Shapes support `rect`, `ellipse`, `line`, `path` and `subtract` (boolean difference). Coordinates use the icon's canvas: `16`, `24` (default) or `32`. Defaults are `fill: "none"`, `stroke: "currentColor"`, `sw: 2`, `cap: "round"`. Path data uses absolute uppercase `M`, `L`, `A`, `C`, `Z` commands.

Example prompt for an AI with the server connected:

> Create a 24×24 "home" icon using a stroked path roof/house outline and a small door, then add a filled variant and export it as Svelte.

### Live sync with the editor

The web editor only connects to the shared store when you click **Connect MCP** in the header (it is opt-in, stored under `glyphbench-mcp-sync`). On first connect it:

1. Saves a one-time backup of existing browser icons to `glyphbench-pre-mcp-backup`.
2. Keeps your existing browser icons authoritative and merges in any new icons from the MCP store — starter icons never replace your local icons.
3. Watches for both sides' changes and saves edits back to `.kata/icons.db`, merging on revision conflicts instead of overwriting.

After the first connection, the editor stores the last synced snapshot under `glyphbench-mcp-base`, so reloads three-way merge your local edits with MCP edits instead of replacing either side. While the MCP server creates or updates an icon, the sidebar shows a subtle shimmering skeleton row for it until the write lands.

While not connected, the editor stays browser-local (`localStorage`) and can still exchange icon libraries with **Export JSON** / **Import JSON**.
