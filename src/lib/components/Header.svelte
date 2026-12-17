<script lang="ts">
	import MotionSpan from '@humanspeak/svelte-motion/html/Span.svelte';
	import { Tooltip } from 'base-ui-svelte/tooltip';
	import IconCursor from '@/assets/icons/icon-cursor.svelte';
	import IconEllipse from '@/assets/icons/icon-ellipse.svelte';
	import IconLine from '@/assets/icons/icon-line.svelte';
	import IconPen from '@/assets/icons/icon-pen.svelte';
	import IconRectangle from '@/assets/icons/icon-rectangle.svelte';
	import { editor } from '@/core/editor.svelte.ts';
	import { GRID_SIZES } from '@/core/geometry.ts';
	import Btn from './ui/Btn.svelte';
	import SelectField from './ui/SelectField.svelte';

	const gridOptions = GRID_SIZES.map((n) => ({
		value: String(n),
		label: `${n} × ${n}`
	}));

	const snapOptions = [
		{ value: '1', label: 'Grid lines' },
		{ value: '.5', label: 'Half units' },
		{ value: '0', label: 'Off' }
	];

	const tools = [
		{
			t: 'select' as const,
			label: 'Select',
			title: 'Select and move (V)',
			shortcut: 'V',
			icon: IconCursor
		},
		{
			t: 'pen' as const,
			label: 'Pen',
			shortcut: 'P',
			title: 'Pen: click points, double-click or Enter to finish (P)',
			icon: IconPen
		},
		{
			t: 'rect' as const,
			label: 'Rectangle',
			title: 'Rectangle (R)',
			shortcut: 'R',
			icon: IconRectangle
		},
		{
			t: 'ellipse' as const,
			label: 'Ellipse',
			title: 'Ellipse (O)',
			shortcut: 'O',
			icon: IconEllipse
		},
		{
			t: 'line' as const,
			label: 'Line',
			title: 'Line (L)',
			shortcut: 'L',
			icon: IconLine
		}
	];

	const tooltipHandles = Object.fromEntries(
		tools.map((tool) => [tool.t, Tooltip.createHandle()])
	) as Record<(typeof tools)[number]['t'], ReturnType<typeof Tooltip.createHandle>>;

	function pickTool(t: (typeof tools)[number]['t']) {
		editor.setTool(t);
		tooltipHandles[t].close();
	}
</script>

<header
	class="col-span-full flex flex-wrap items-center gap-2 border-b border-line bg-panel py-2 pr-3 pl-5"
>
	<span class="mr-2.5 text-[15px] font-bold">Kata</span>
	<label class="inline-flex items-center gap-1">
		Canvas <SelectField
			id="grid"
			ariaLabel="Canvas size"
			value={String(editor.grid)}
			options={gridOptions}
			onChange={(value) => editor.setGrid(+value)}
		/>
	</label>
	<label class="inline-flex items-center gap-1">
		Snap <SelectField
			id="snap"
			ariaLabel="Snap to grid"
			value={String(editor.step)}
			options={snapOptions}
			onChange={(value) => (editor.step = +value)}
		/>
	</label>
	<label>
		<input
			id="keys"
			type="checkbox"
			checked={editor.keys}
			onchange={(e) => (editor.keys = e.currentTarget.checked)}
		/>
		Keylines
	</label>
	<div class="flex flex-1 items-center justify-center">
		<Tooltip.Provider delay={600} closeDelay={0} timeout={400}>
			<div class="flex items-center gap-2 rounded-2xl border border-line p-1">
				{#each tools as tool, index (tool.t)}
					<div class="group flex items-center gap-2">
						<Tooltip.Root handle={tooltipHandles[tool.t]}>
							<Tooltip.Trigger
								aria-label={tool.label}
								class="flex cursor-pointer items-center gap-2 rounded-xl p-1.5! [font:inherit] {editor.tool ===
								tool.t
									? 'border-acc bg-accbg text-acc'
									: 'border-line bg-panel text-inherit hover:border-acc'}"
								onclick={() => pickTool(tool.t)}
							>
								<MotionSpan
									class="inline-flex"
									initial={{ opacity: 0, y: 3, scale: 0.96 }}
									animate={{ opacity: 1, y: 0, scale: 1 }}
									transition={{ duration: 0.24, delay: index * 0.045, ease: 'easeOut' }}
								>
									<tool.icon size={24} />
								</MotionSpan>
							</Tooltip.Trigger>
							<Tooltip.Portal>
								<Tooltip.Positioner side="bottom" sideOffset={8}>
									<Tooltip.Popup
										class="popup-motion z-50 max-w-64 rounded-md border border-line bg-panel px-2 py-1.5 text-xs text-ink shadow-lg"
										onclick={() => tooltipHandles[tool.t].close()}
									>
										{tool.title}
									</Tooltip.Popup>
								</Tooltip.Positioner>
							</Tooltip.Portal>
						</Tooltip.Root>

						<!-- <div class="h-4 border-r border-line group-last:hidden"></div> -->
					</div>
				{/each}
			</div>
		</Tooltip.Provider>
	</div>
	<Btn
		id="flat"
		title="Merge the selected shapes (or all shapes) into one path"
		onclick={() => editor.flatten()}
	>
		Flatten
	</Btn>
	<Btn
		id="subtract"
		title="First selected shape is the base; the rest are cut from it"
		onclick={() => editor.subtract()}
	>
		Subtract
	</Btn>
	<Btn id="undo" onclick={() => editor.undo()}>Undo</Btn>
	<Btn id="redo" onclick={() => editor.redo()}>Redo</Btn>
</header>
