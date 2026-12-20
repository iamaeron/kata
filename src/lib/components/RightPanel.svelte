<script lang="ts">
	import { Popover } from 'base-ui-svelte/popover';
	import { editor } from '@/core/editor.svelte.ts';
	import { GRID_SIZES } from '@/core/geometry.ts';
	import ExportPanel from './ExportPanel.svelte';
	import PropsPanel from './PropsPanel.svelte';
	import SelectField from './ui/SelectField.svelte';
	import Switch from './ui/Switch.svelte';

	let exportContent = $state<HTMLDivElement>();

	const snapOptions = [
		{ value: '1', label: 'Grid lines' },
		{ value: '.5', label: 'Half units' },
		{ value: '0', label: 'Off' }
	];
</script>

<div class="flex min-h-full flex-col gap-3 py-1">
	<section aria-label="Canvas guides" class="space-y-3 rounded-lg bg-white/[0.035] p-3">
		<div class="flex items-center justify-between gap-3">
			<label for="grid" class="w-8 shrink-0 text-mut">Canvas</label>
			<SelectField
				id="grid"
				class="min-w-0 flex-1"
				triggerClass="h-7 border-0"
				ariaLabel="Canvas size"
				value={String(editor.grid)}
				options={GRID_SIZES.map((n) => ({ value: String(n), label: `${n} × ${n}` }))}
				onChange={(value) => editor.setGrid(+value)}
			/>
		</div>
		<div class="flex items-center justify-between gap-3">
			<label for="snap" class="w-8 shrink-0 text-mut">Snap</label>
			<SelectField
				id="snap"
				class="min-w-0 flex-1"
				triggerClass="h-7 border-0"
				ariaLabel="Snap to grid"
				value={String(editor.step)}
				options={snapOptions}
				onChange={(value) => (editor.step = +value)}
			/>
		</div>
		<div class="flex items-center justify-between gap-3">
			<label for="keys" class="cursor-pointer">Keylines</label>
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
		<section class="mt-auto rounded-lg bg-white/[0.035] p-3">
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
							class="popup-motion max-h-[min(80dvh,600px)] w-80 max-w-[calc(100vw-24px)] overflow-y-auto rounded-xl border border-[#090909] bg-panel p-4 text-ink shadow-[inset_0_0_0_1px_#373737,0_12px_32px_#0008] outline-none"
						>
							<div class="mb-4 flex items-center justify-between">
								<Popover.Title class="font-semibold">Export</Popover.Title>
								<Popover.Close
									aria-label="Close export"
									class="flex size-6 cursor-pointer items-center justify-center rounded text-lg text-mut hover:bg-bg hover:text-ink"
								>
									×
								</Popover.Close>
							</div>
							<div bind:this={exportContent}><ExportPanel portalContainer={exportContent} /></div>
						</Popover.Popup>
					</Popover.Positioner>
				</Popover.Portal>
			</Popover.Root>
		</section>
	{/if}
</div>
