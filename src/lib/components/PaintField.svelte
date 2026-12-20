<script lang="ts">
	import type { Snippet } from 'svelte';
	import { commitExpression, expressionKeys } from '@/core/expressions';
	import ColorPicker, { ChromeVariant } from 'svelte-awesome-color-picker';
	import { Popover } from 'base-ui-svelte/popover';
	import { editor } from '@/core/editor.svelte';
	import SelectField from './ui/SelectField.svelte';

	let {
		kind,
		label,
		value,
		opacity,
		children
	}: {
		kind: string;
		label: string;
		value: string;
		opacity: number;
		children?: Snippet;
	} = $props();
	let open = $state(false);
	let pickerHex = $state('#eeeeee');
	let wrapper: HTMLDivElement;
	const custom = $derived(value !== 'none' && value !== 'currentColor');
	const color = $derived(value === 'currentColor' ? 'var(--ink)' : value);
	const options = [
		{ value: 'none', label: 'None' },
		{ value: 'currentColor', label: 'Icon color' },
		{ value: 'custom', label: 'Custom' }
	];
	let scrubbed = false;
	let drag: { id: number; x: number; value: number; moved: boolean } | null = null;
	function startOpacityDrag(e: PointerEvent) {
		if (drag || e.button !== 0 || !e.isPrimary) return;
		scrubbed = false;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		drag = { id: e.pointerId, x: e.clientX, value: Math.round(opacity * 100), moved: false };
		editor.beginPropertyDrag();
	}
	function scrubOpacity(e: PointerEvent) {
		if (!drag || drag.id !== e.pointerId) return;
		const dx = e.clientX - drag.x;
		if (!drag.moved && Math.abs(dx) < 3) return;
		drag.moved = scrubbed = true;
		editor.setProp(
			kind + 'Opacity',
			Math.max(0, Math.min(100, drag.value + Math.round(dx / 4))) / 100
		);
	}
	function endOpacityDrag(e?: PointerEvent) {
		if (!drag || (e && drag.id !== e.pointerId)) return;
		drag = null;
		editor.endPropertyDrag();
	}
	$effect(() => () => endOpacityDrag());

	function preparePicker() {
		const base = custom ? value : getComputedStyle(wrapper).color;
		// Resolve CSS colors into the hexadecimal value accepted by the picker.
		const canvas = document.createElement('canvas');
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = base;
		const normalized = ctx.fillStyle;
		const rgb = normalized.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
		const hex = normalized.startsWith('#')
			? normalized.slice(0, 7)
			: rgb
				? '#' +
					rgb
						.slice(1)
						.map((n) => Number(n).toString(16).padStart(2, '0'))
						.join('')
				: '#eeeeee';
		pickerHex =
			hex +
			Math.round(opacity * 255)
				.toString(16)
				.padStart(2, '0');
	}
</script>

<svelte:window
	onpointerup={endOpacityDrag}
	onpointercancel={endOpacityDrag}
	onblur={() => endOpacityDrag()}
/>

<div bind:this={wrapper} class="space-y-2.5">
	<div class="font-medium">{label}</div>
	<div class="flex items-center gap-1.5">
		<div class="relative min-w-0 flex-1">
			<SelectField
				class="w-full"
				triggerClass="h-7 border-0 !pl-8"
				ariaLabel={label + ' paint'}
				value={custom ? 'custom' : value}
				{options}
				onChange={(next) =>
					editor.setProp(kind, next === 'custom' ? (custom ? value : '#fab283') : next)}
			/>
			<Popover.Root
				bind:open
				onOpenChange={(next) => {
					if (next) preparePicker();
					else editor.endPropertyDrag();
				}}
			>
				<Popover.Trigger
					aria-label={label + ' color picker'}
					title={'Choose ' + label.toLowerCase() + ' color'}
					data-ui-trigger
					class="paint-swatch absolute top-1/2 left-1.5 size-5 -translate-y-1/2 overflow-hidden rounded border-0 p-0"
				>
					<span
						class="absolute inset-0"
						style:background={value === 'none' ? 'transparent' : color}
						style:opacity
					></span>
					{#if value === 'none'}<span class="empty absolute inset-0"></span>{/if}
				</Popover.Trigger>
				<Popover.Portal>
					<Popover.Positioner side="left" align="start" sideOffset={12} class="z-60">
						<Popover.Popup
							aria-label={label + ' color'}
							class="picker rounded-xl border border-line bg-panel p-2 shadow-xl"
							onpointerdown={() => editor.beginPropertyDrag()}
							onpointerup={() => editor.endPropertyDrag()}
							onpointercancel={() => editor.endPropertyDrag()}
						>
							<Popover.Title class="mb-2 flex items-center justify-between px-2 font-medium">
								{label} color
								<Popover.Close
									aria-label="Close color picker"
									class="cursor-pointer rounded px-2 text-mut hover:text-ink"
								>
									×
								</Popover.Close>
							</Popover.Title>
							{#if open}
								<ColorPicker
									hex={pickerHex}
									components={ChromeVariant}
									sliderDirection="horizontal"
									isDialog={false}
									isAlpha
									onInput={({ rgb }) => {
										if (!rgb) return;
										const hex =
											'#' +
											[rgb.r, rgb.g, rgb.b]
												.map((n) => Math.round(n).toString(16).padStart(2, '0'))
												.join('');
										editor.setProp(kind, hex);
										editor.setProp(kind + 'Opacity', rgb.a);
									}}
								/>
							{/if}
						</Popover.Popup>
					</Popover.Positioner>
				</Popover.Portal>
			</Popover.Root>
		</div>
		<label class="relative shrink-0">
			<input
				onclick={(e) => {
					if (!scrubbed) e.currentTarget.select();
				}}
				onpointerdown={startOpacityDrag}
				onpointermove={scrubOpacity}
				onlostpointercapture={endOpacityDrag}
				type="text"
				onkeydown={expressionKeys}
				aria-label={label + ' opacity'}
				class="no-spin h-7 w-12 cursor-ew-resize touch-none pr-5 text-right tabular-nums"
				value={Math.round(opacity * 100)}
				onchange={(e) => {
					const current = Math.round(opacity * 100);
					let percentage = current;
					commitExpression(e.currentTarget, current, (n) => {
						percentage = Math.max(0, Math.min(100, n));
						editor.setProp(kind + 'Opacity', percentage / 100);
					});
					e.currentTarget.value = String(Math.round(percentage));
				}}
			/>
			<span class="pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2 text-mut">
				%
			</span>
		</label>
		{@render children?.()}
	</div>
</div>

<style>
	:global(.paint-swatch) {
		color: var(--ink);
		background: transparent;
	}
	:global(.paint-swatch)::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-conic-gradient(#555 0 25%, #aaa 0 50%) 0 0 / 8px 8px;
	}
	.empty {
		background: linear-gradient(-45deg, transparent 46%, #f07878 47% 53%, transparent 54%);
	}
	:global(.picker) {
		--cp-bg-color: var(--panel);
		--cp-text-color: var(--ink);
		--cp-border-color: var(--line);
		--cp-input-color: var(--cv);
		--cp-button-hover-color: var(--bg);
		--focus-color: var(--acc);
	}
</style>
