<script lang="ts">
	import IconCode from '@/assets/icons/icon-code.svelte';
	import { Popover } from 'base-ui-svelte/popover';
	import { editor } from '@/core/editor.svelte.ts';
	import { GRID_SIZES } from '@/core/geometry.ts';
	import ExportPanel from './ExportPanel.svelte';
	import PropsPanel from './PropsPanel.svelte';
	import SelectField from './ui/SelectField.svelte';
	import Switch from './ui/Switch.svelte';

	let showExportCode = $state(false);
	let exportContent = $state<HTMLDivElement>();

	const snapOptions = [
		{ value: '1', label: 'Grid lines' },
		{ value: '0.5', label: 'Half units' },
		{ value: '0', label: 'Off' }
	];
</script>

<div class="flex min-h-full flex-col gap-3 py-1">
	<section aria-label="Canvas guides" class="space-y-3 rounded-lg bg-white/[0.035] p-3">
		<div class="grid grid-cols-2 items-center gap-3">
			<label for="grid" class="text-mut">Canvas</label>
			<SelectField
				id="grid"
				class="w-full"
				triggerClass="h-7 border-0"
				ariaLabel="Canvas size"
				value={String(editor.grid)}
				options={GRID_SIZES.map((n) => ({ value: String(n), label: `${n} × ${n}` }))}
				onChange={(value) => editor.setGrid(+value)}
			/>
		</div>
		<div class="grid grid-cols-2 items-center gap-3">
			<label for="snap" class="text-mut">Snap</label>
			<SelectField
				id="snap"
				class="w-full"
				triggerClass="h-7 border-0"
				ariaLabel="Snap to grid"
				value={String(editor.step)}
				options={snapOptions}
				onChange={(value) => (editor.step = +value)}
			/>
		</div>
		<div class="flex items-center justify-between gap-3">
			<label for="keys" class="cursor-pointer text-mut">Keylines</label>
			<Switch
				id="keys"
				label="Keylines"
				checked={editor.keys}
				onCheckedChange={(checked) => (editor.keys = checked)}
			/>
		</div>
	</section>
	{#if editor.icons.length}
		<div id="props"><PropsPanel /></div>
		<section class="mt-auto">
			<!-- <section class="mt-auto rounded-lg bg-white/[0.035] p-3"> -->
			<Popover.Root>
				<Popover.Trigger
					class="flex h-8 w-full cursor-pointer items-center justify-center rounded-md bg-[#2a2929] font-medium hover:bg-[#343333] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc"
				>
					Export
				</Popover.Trigger>
				<Popover.Portal>
					<Popover.Positioner
						side="left"
						align="end"
						sideOffset={16}
						collisionAvoidance={{ side: 'flip', align: 'shift' }}
						class="z-50"
					>
						<Popover.Popup
							class="modal-surface popup-motion max-h-[min(80dvh,600px)] w-80 max-w-[calc(100vw-24px)] overflow-y-auto p-4 text-ink"
						>
							<div class="mb-4 flex items-center justify-between">
								<Popover.Title class="font-semibold">Export</Popover.Title>
								<div class="flex items-center gap-1">
									<button
										type="button"
										aria-label="Toggle SVG code"
										aria-pressed={showExportCode}
										aria-expanded={showExportCode}
										aria-controls="code"
										onclick={() => (showExportCode = !showExportCode)}
										class="flex size-6 cursor-pointer items-center justify-center rounded text-mut hover:bg-[#343333] hover:text-ink"
									>
										<IconCode size={16} />
									</button>
									<Popover.Close
										aria-label="Close export"
										class="flex size-6 cursor-pointer items-center justify-center rounded text-lg text-mut hover:bg-[#343333] hover:text-ink"
									>
										×
									</Popover.Close>
								</div>
							</div>
							<div bind:this={exportContent}>
								<ExportPanel portalContainer={exportContent} showCode={showExportCode} />
							</div>
						</Popover.Popup>
					</Popover.Positioner>
				</Popover.Portal>
			</Popover.Root>
		</section>
	{/if}
</div>
