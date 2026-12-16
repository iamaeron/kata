<script lang="ts">
	import { editor } from '@/core/editor.svelte.ts';
	import { svgOf } from '@/core/geometry.ts';
	import ItemButton from './ui/ItemButton.svelte';
</script>

<div id="tabs" class="flex flex-wrap gap-1">
	{#each editor.icon.variants as v (v.id)}
		<ItemButton on={v.id === editor.variantId} onclick={() => editor.selectVariant(v.id)}>
			<span class="flex shrink-0">{@html svgOf(v, 18)}</span>
			<span>{v.name}</span>
		</ItemButton>
	{/each}
</div>
