<script lang="ts">
	import 'allo-font/allo.css';
	import './layout.css';
	import favicon from '@/assets/favicon.svg';
	import type { LayoutProps } from './$types';
	import QueryScope from '@/components/QueryScope.svelte';

	let { data, children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{#key data.user?.id ?? 'guest'}
	<QueryScope>{@render children()}</QueryScope>
{/key}
