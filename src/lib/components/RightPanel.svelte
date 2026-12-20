<script lang="ts">
	import { editor } from '@/core/editor.svelte.ts';
	import ExportPanel from './ExportPanel.svelte';
	import PropsPanel from './PropsPanel.svelte';
	import SelectField from './ui/SelectField.svelte';

	const snapOptions = [
		{ value: '1', label: 'Grid lines' },
		{ value: '.5', label: 'Half units' },
		{ value: '0', label: 'Off' }
	];
</script>

<div class="flex min-h-full flex-col py-1">
	<section aria-label="Canvas guides" class="space-y-4 border-b border-line pb-5">
		<div class="flex items-center justify-between gap-3">
			<label for="snap" class="text-mut">Snap</label>
			<SelectField
				id="snap"
				class="w-36"
				triggerClass="h-7 border-0"
				ariaLabel="Snap to grid"
				value={String(editor.step)}
				options={snapOptions}
				onChange={(value) => (editor.step = +value)}
			/>
		</div>
		<label class="flex cursor-pointer items-center gap-2">
			<input
				id="keys"
				type="checkbox"
				checked={editor.keys}
				onchange={(e) => (editor.keys = e.currentTarget.checked)}
			/>
			Keylines
		</label>
	</section>
	{#if editor.icons.length}
		<div id="props" class="py-5"><PropsPanel /></div>
		<section class="mt-auto border-t border-line pt-5">
			<h3 class="mb-4 font-semibold">Export</h3>
			<ExportPanel />
		</section>
	{/if}
</div>
