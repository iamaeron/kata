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

Kata exposes a project-scoped Streamable HTTP MCP endpoint. Connect with a URL
and an access key; your AI client does not need a local Kata checkout.

1. Sign in and open the project you want the AI to edit.
2. Click **Connect MCP** in the editor or dashboard project menu.
3. Copy the MCP URL and generate an access key.
4. Add the URL to your client with `Authorization: Bearer YOUR_PROJECT_ACCESS_KEY`,
   or select your client and copy the generated remote configuration.

Keys are shown once, expire after 90 days, and can be revoked in **Connect MCP**.
Each URL is tied to one project, and a key cannot access another project.
Anonymous editor collections are not available through MCP. Hosted exports
return SVG/Svelte/TSX code without writing files on the app server.

The endpoint uses stateless JSON responses, so it does not need a persistent
server session or SSE connection. The old stdio bridge remains available for
existing configurations. See [MCP setup](docs/mcp.md) for client examples,
permissions, conflict handling, and optional stdio setup.

Available tools:

- `list_icons` / `get_icon`: inspect the connected project and rendered icons.
- `create_icon`, `update_icon`, `delete_icon`: manage icons in that project.
- `set_shapes`, `update_shape`, `delete_shape`: draw and edit layers.
- `add_variant`, `rename_variant`, `delete_variant`: manage icon variants.
- `export_icon` / `export_sprite`: export SVG, Svelte, TSX, or an SVG sprite.

Shapes support `rect`, `ellipse`, `line`, `path`, and `subtract`. Canvas sizes
are 16, 24, and 32. Path commands use absolute uppercase `M`, `L`, `A`, `C`, `Z`.

### Layer groups

Select two or more top-level layers and choose **Group layers** from a layer’s actions, or press **Ctrl/Cmd+G**. Expand the group to edit individual children. **Ctrl/Cmd+Shift+G** ungroups a selected top-level group.

Select a group with another layer and choose **Subtract**. Stack order still determines the base: the bottom selected layer stays, and the upper layers or groups cut into it. Groups retain their editable children and overlapping cutters form a union.

Stroke width and corner radius can be adjusted by dragging their inputs horizontally or by typing a value or expression.
