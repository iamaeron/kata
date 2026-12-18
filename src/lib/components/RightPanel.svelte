<script lang="ts">
	import ExportPanel from './ExportPanel.svelte';
	import PropsPanel from './PropsPanel.svelte';
</script>

<div class="flex min-h-full flex-col divide-y divide-line">
	<div id="props" class="pb-4"><PropsPanel /></div>
	<section class="mt-auto pt-4">
		<h3 class="mb-2 font-semibold">Export</h3>
		<ExportPanel />
	</section>
</div>
