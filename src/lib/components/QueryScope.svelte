<script lang="ts">
	import { browser } from '$app/env';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { onDestroy, type Snippet } from 'svelte';
	import { queryRetry } from '@/queries/projects';
	let { children }: { children: Snippet } = $props();
	// A component instance is request-local during SSR and lives across browser
	// navigation. The layout remounts this scope whenever the user changes.
	const client = new QueryClient({
		defaultOptions: {
			queries: {
				enabled: browser,
				staleTime: 60_000,
				gcTime: 600_000,
				refetchOnWindowFocus: false,
				retry: queryRetry
			},
			mutations: { retry: false, gcTime: 0 }
		}
	});
	onDestroy(() => client.clear());
</script>

<QueryClientProvider {client}>{@render children()}</QueryClientProvider>
