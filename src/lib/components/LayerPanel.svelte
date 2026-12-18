<script lang="ts">
	import LayerList from './LayerList.svelte';
</script>

<section
	id="layer-panel"
	aria-labelledby="layer-heading"
	class="rounded-xl bg-panel/95 p-2 shadow-lg backdrop-blur-md"
>
	<h3 id="layer-heading" class="mb-1.5 pl-1 text-sm font-bold">Layers</h3>
	<div id="layers" class="flex max-h-56 flex-col gap-0.5 overflow-auto pr-0.5">
		<LayerList />
	</div>
</section>
