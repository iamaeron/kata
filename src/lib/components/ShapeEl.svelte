<script lang="ts">
	import { shapeParts, type ElMode } from '@/core/geometry.ts';
	import type { Shape } from '@/core/types.ts';

	let { s, mode = 'plain' }: { s: Shape; mode?: ElMode } = $props();

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const parts = $derived(shapeParts(s, mode).map((p) => ({ tag: p.tag, attrs: p.attrs as any })));
</script>

{#each parts as p, i (i)}
	{#if p.tag === 'rect'}
		<rect {...p.attrs} />
	{:else if p.tag === 'ellipse'}
		<ellipse {...p.attrs} />
	{:else if p.tag === 'line'}
		<line {...p.attrs} />
	{:else}
		<path {...p.attrs} />
	{/if}
{/each}
