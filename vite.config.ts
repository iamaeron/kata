import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-auto';
import { sveltekit } from '@sveltejs/kit/vite';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

/** Absolute import root: `@/core/...`, `@/components/...`, `@/assets/...` */
const lib = fileURLToPath(new URL('./src/lib', import.meta.url));

export default defineConfig({
	// This dependency exports raw .svelte components and rune modules. Keep it
	// in Vite's SSR pipeline instead of letting Node import those files directly.
	ssr: { noExternal: ['@tanstack/svelte-query'] },
	resolve: {
		alias: [{ find: /^@\//, replacement: lib + '/' }]
	},
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// adapter-auto only supports some environments, see https://svelte.dev/docs/kit/adapter-auto for a list.
			// If your environment is not supported, or you settled on a specific environment, switch out the adapter.
			// See https://svelte.dev/docs/kit/adapters for more information about adapters.
			adapter: adapter()
		})
	]
});
