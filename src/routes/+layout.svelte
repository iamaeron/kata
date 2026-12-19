<script lang="ts">
	import DemoLinks from './demo/DemoLinks.svelte';
	import 'allo-font/allo.css';
	import './layout.css';
	import favicon from '@/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}
<DemoLinks />
