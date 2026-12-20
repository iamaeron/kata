<script lang="ts">
	import ExportPanel from './ExportPanel.svelte';
	import PropsPanel from './PropsPanel.svelte';
</script>

<div class="flex min-h-full flex-col gap-8 py-1">
	<div id="props"><PropsPanel /></div>
	<section class="mt-auto pt-2">
		<h3 class="mb-4 font-semibold">Export</h3>
		<ExportPanel />
	</section>
</div>
