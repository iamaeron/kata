<script lang="ts">
	import { MotionSpan } from '@humanspeak/svelte-motion';
	import { Tooltip } from 'base-ui-svelte/tooltip';
	import { onMount } from 'svelte';
	import IconCursor from '@/assets/icons/icon-cursor.svelte';
	import IconEllipse from '@/assets/icons/icon-ellipse.svelte';
	import IconLine from '@/assets/icons/icon-line.svelte';
	import IconPen from '@/assets/icons/icon-pen.svelte';
	import IconRectangle from '@/assets/icons/icon-rectangle.svelte';
	import { editor } from '@/core/editor.svelte.ts';
	import Canvas from './Canvas.svelte';
	import PreviewStrip from './PreviewStrip.svelte';
	let { class: className = '' }: { class?: string } = $props();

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

	let panel: HTMLElement;
	let content: HTMLDivElement;
	let gridStepX = $state(0);
	let gridStepY = $state(0);
	let gridOffsetX = $state(0);
	let gridOffsetY = $state(0);
	let syncFrame = 0;

	function pickTool(t: (typeof tools)[number]['t']) {
		editor.setTool(t);
		tooltipHandles[t].close();
	}

	function syncGrid() {
		const canvas = panel.querySelector<SVGSVGElement>('#cv');
		const matrix = canvas?.getScreenCTM();
		if (!canvas || !matrix) return;

		const bounds = panel.getBoundingClientRect();
		gridStepX = matrix.a;
		gridStepY = matrix.d;
		gridOffsetX = matrix.e - bounds.left + panel.scrollLeft;
		gridOffsetY = matrix.f - bounds.top + panel.scrollTop;
	}

	function scheduleGridSync() {
		if (syncFrame) cancelAnimationFrame(syncFrame);
		syncFrame = requestAnimationFrame(() => {
			syncFrame = 0;
			syncGrid();
		});
	}

	onMount(() => {
		const canvas = panel.querySelector<SVGSVGElement>('#cv');
		if (!canvas) throw new Error('MainPanel expected an SVG canvas with id "cv".');

		const observer = new ResizeObserver(scheduleGridSync);
		observer.observe(panel);
		observer.observe(content);
		observer.observe(canvas);
		panel.addEventListener('scroll', scheduleGridSync, { passive: true });
		window.addEventListener('resize', scheduleGridSync, { passive: true });
		scheduleGridSync();

		return () => {
			observer.disconnect();
			panel.removeEventListener('scroll', scheduleGridSync);
			window.removeEventListener('resize', scheduleGridSync);
			if (syncFrame) cancelAnimationFrame(syncFrame);
		};
	});

	$effect(() => {
		void editor.grid;
		scheduleGridSync();
	});
</script>

<main
	bind:this={panel}
	class="relative flex min-h-0 w-full min-w-0 flex-1 flex-col items-center overflow-auto p-3 {className}"
>
	<!-- Subtle grid lines matching canvas grid -->
	<div
		class="pointer-events-none absolute inset-0 overflow-hidden"
		style="background-image:
			linear-gradient(var(--grid-subtle) 1px, transparent 1px),
			linear-gradient(90deg, var(--grid-subtle) 1px, transparent 1px);
			background-size: {gridStepX}px {gridStepY}px;
			background-position: {gridOffsetX}px {gridOffsetY}px;"
	></div>
	<div
		class="relative z-20 flex w-full shrink-0 flex-wrap items-center justify-center px-3 py-2 max-[900px]:pr-3"
	>
		<div class="flex flex-wrap items-center justify-center rounded-xl bg-panel p-1">
			<Tooltip.Provider delay={600} closeDelay={0} timeout={400}>
				<div class="flex items-center gap-2 bg-panel">
					{#each tools as tool, index (tool.t)}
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
									class="inline-flex items-center"
									initial={{ opacity: 0, y: 3, scale: 0.96 }}
									animate={{ opacity: 1, y: 0, scale: 1 }}
									transition={{ duration: 0.24, delay: index * 0.045, ease: 'easeOut' }}
								>
									<tool.icon size={24} />
									<p class="ml-2 opacity-50">{tool.shortcut}</p>
								</MotionSpan>
							</Tooltip.Trigger>
							<Tooltip.Portal>
								<Tooltip.Positioner side="bottom" sideOffset={8} class="z-50">
									<Tooltip.Popup
										class="popup-motion z-60 max-w-64 rounded-md border border-line bg-panel px-2 py-1.5 text-xs text-ink shadow-lg"
										onclick={() => tooltipHandles[tool.t].close()}
									>
										{tool.title}
									</Tooltip.Popup>
								</Tooltip.Positioner>
							</Tooltip.Portal>
						</Tooltip.Root>
					{/each}
				</div>
			</Tooltip.Provider>
			<div class="mx-4 h-4 border-r border-line"></div>
			<div id="bar" class="flex flex-wrap items-center gap-1.5">
				<input
					id="iname"
					aria-label="Icon name"
					class="box-content w-[110px] rounded-xl px-3 py-2 font-bold"
					value={editor.icon.name}
					onchange={(e) => editor.renameIcon(e.currentTarget.value)}
				/>
				<PreviewStrip />
			</div>
		</div>
	</div>
	<div
		bind:this={content}
		class="relative z-10 flex min-h-0 w-full flex-1 items-center justify-center"
	>
		<Canvas />
	</div>
</main>
