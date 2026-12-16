<script lang="ts">
	import { shapeAttrs, type ElMode } from '@/core/geometry.ts';
	import type { Shape } from '@/core/types.ts';

	let { s, mode = 'plain' }: { s: Shape; mode?: ElMode } = $props();

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const a = $derived(shapeAttrs(s, mode) as any);
</script>

{#if s.type === 'rect'}
	<rect {...a} />
{:else if s.type === 'ellipse'}
	<ellipse {...a} />
{:else if s.type === 'line'}
	<line {...a} />
{:else}
	<path {...a} />
{/if}
