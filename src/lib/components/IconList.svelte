<script lang="ts">
import { editor } from "@/core/editor.svelte.ts";
import { svgOf } from "@/core/geometry.ts";
import Btn from "./ui/Btn.svelte";
import ItemButton from "./ui/ItemButton.svelte";
</script>

<h3 class="mb-1.5 mt-3.5 text-[13px] font-bold first:mt-0">Icons</h3>
<div class="my-1.5 flex flex-wrap gap-1.5">
	<Btn id="newi" onclick={() => editor.newIcon()}>New</Btn>
	<Btn id="dupi" onclick={() => editor.dupIcon()}>Duplicate</Btn>
	<Btn id="deli" onclick={() => editor.delIcon()}>Delete</Btn>
</div>
<div id="list" class="mt-2 flex flex-col gap-0.5">
	{#each editor.icons as i (i.id)}
		<ItemButton on={i.id === editor.iconId} onclick={() => editor.selectIcon(i.id)}>
			<span class="flex shrink-0">{@html svgOf(i.variants[0], 22)}</span>
			<span class="flex-1 truncate">{i.name}</span>
			<em class="not-italic text-mut">{i.variants.length}</em>
		</ItemButton>
	{/each}
</div>
