<script lang="ts">
	import { editor } from '@/core/editor.svelte.ts';
	import ItemButton from './ui/ItemButton.svelte';

	const list = $derived([...editor.shapes].reverse());
</script>

{#if list.length}
	{#each list as s (s.id)}
		<ItemButton
			on={editor.sel.has(s.id)}
			onclick={(e) => editor.selectLayer(s.id, e.shiftKey)}>{s.type}</ItemButton
		>
	{/each}
{:else}
	<p class="my-1 text-mut">No shapes yet.</p>
{/if}
