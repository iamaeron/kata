<script lang="ts">
	import IconAngle from '@/assets/icons/icon-angle.svelte';
	import IconRadius from '@/assets/icons/icon-radius.svelte';
	import { editor } from '@/core/editor.svelte.ts';
	import { boundsOf, boundsOfMany, r2 } from '@/core/geometry.ts';
	import type { ShapeType } from '@/core/types.ts';
	import Btn from './ui/Btn.svelte';
	import Row from './ui/Row.svelte';
	import SelectField from './ui/SelectField.svelte';

	const ss = $derived(editor.selShapes);
	const one = $derived(ss.length === 1 ? ss[0] : null);
	const multi = $derived(ss.length > 1);
	const s = $derived(ss[0] ?? editor.style);
	const GEO: Partial<Record<ShapeType, string[]>> = {
		rect: ['x', 'y', 'w', 'h'],
		ellipse: ['x', 'y', 'w', 'h'],
		line: ['x1', 'y1', 'x2', 'y2'],
		path: ['x', 'y', 'w', 'h']
	};
	const G = $derived(one ? (GEO[one.type] ?? null) : null);
	// Paths store a `d` string, not x/y/w/h, so report their bounding box instead.
	const pathBox = $derived(one && one.type === 'path' ? boundsOf(one) : null);
	// Combined outer dimension of a multi-selection.
	const combo = $derived(multi ? boundsOfMany(ss) : null);
	const geoVal = (k: string) => {
		if (pathBox) return +(pathBox as unknown as Record<string, number>)[k] || 0;
		return +((one as unknown as Record<string, number>)[k] ?? 0) || 0;
	};
	const vals = $derived(editor.radVals());
	const same = $derived(vals.every((v) => r2(v) === r2(vals[0])));
	const smoothVals = $derived(editor.smoothVals());
	const smoothPct = $derived(smoothVals.map((v) => Math.round(v * 100)));
	const smoothSame = $derived(smoothPct.length > 0 && smoothPct.every((v) => v === smoothPct[0]));
	let drag: { id: number; x: number; radius: number; moved: boolean } | null = null;

	function startDrag(e: PointerEvent, radius = false) {
		if (drag || e.button !== 0 || !e.isPrimary) return;
		if (radius) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		drag = { id: e.pointerId, x: e.clientX, radius: radius ? vals[0] : 0, moved: false };
		editor.beginPropertyDrag();
	}

	function scrub(e: PointerEvent) {
		if (!drag || drag.id !== e.pointerId) return;
		const dx = e.clientX - drag.x;
		if (!drag.moved && Math.abs(dx) < 3) return;
		drag.moved = true;
		editor.applyRadius(Math.max(0, r2(drag.radius + Math.round(dx / 4) / 4)));
	}

	function endDrag(e?: PointerEvent) {
		if (!drag || (e && drag.id !== e.pointerId)) return;
		drag = null;
		editor.endPropertyDrag();
	}

	$effect(() => () => endDrag());
	const rots = $derived(ss.map((x) => r2(x.rot ?? 0)));
	// Display rotation as a fixed `00.0` style (always one decimal, zero-padded).
	const rotFmt = (v: number) => {
		const sign = v < 0 ? '-' : '';
		return sign + Math.abs(v).toFixed(1).padStart(4, '0');
	};
	const sameRot = $derived(rots.length > 0 && rots.every((v) => v === rots[0]));
	const isCustom = (v: string) => v !== 'none' && v !== 'currentColor';
	const colorOf = (v: string) => (isCustom(v) && /^#[0-9a-f]{6}$/i.test(v) ? v : '#fab283');
	const shortFieldLabel = (k: string, label: string) =>
		({ sw: 'W', x: 'x', y: 'y', w: 'w', h: 'h', x1: 'x₁', y1: 'y₁', x2: 'x₂', y2: 'y₂' })[k] ??
		label.charAt(0).toUpperCase();
	const paintOptions = [
		{ value: 'none', label: 'None' },
		{ value: 'currentColor', label: 'Icon color' },
		{ value: 'custom', label: 'Custom' }
	];
</script>

<svelte:window onpointerup={endDrag} onpointercancel={endDrag} onblur={() => endDrag()} />

{#snippet paint(k: string, label: string, value: string)}
	{@const opacity = k === 'fill' ? (s.fillOpacity ?? 1) : (s.strokeOpacity ?? 1)}
	{@const pct = Math.round(opacity * 100)}
	{@const color = value === 'currentColor' ? 'var(--ink)' : colorOf(value)}
	<div class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 py-2">
		<div class="flex min-w-0 items-center gap-2">
			<span class="w-12 shrink-0 font-medium">{label}</span>
			<SelectField
				class="w-0 flex-1"
				ariaLabel={label + ' paint'}
				value={isCustom(value) ? 'custom' : value}
				options={paintOptions}
				onChange={(v) => editor.setProp(k, v === 'custom' ? colorOf(value) : v)}
			/>
		</div>
		<label
			class="swatch"
			class:empty={value === 'none'}
			style:background-color={value === 'none' ? 'var(--cv)' : color}
		>
			<input
				type="color"
				aria-label={label + ' color'}
				value={colorOf(value)}
				onchange={(e) => editor.setProp(k, e.currentTarget.value)}
			/>
		</label>
		{#if value !== 'none'}
			<input
				type="range"
				class="opacity"
				min="0"
				max="100"
				step="1"
				aria-label={label + ' opacity slider'}
				aria-valuetext={pct + '%'}
				style:--paint={color}
				value={pct}
				onpointerdown={(e) => startDrag(e)}
				oninput={(e) => editor.setProp(k + 'Opacity', e.currentTarget.valueAsNumber / 100)}
			/>
			<label class="relative">
				<input
					type="number"
					class="no-spin w-14 pr-5 text-right tabular-nums"
					min="0"
					max="100"
					step="1"
					aria-label={label + ' opacity'}
					value={pct}
					onchange={(e) => {
						const field = e.currentTarget;
						const n = field.value === '' ? pct : Math.max(0, Math.min(100, field.valueAsNumber));
						field.value = String(n);
						editor.setProp(k + 'Opacity', n / 100);
					}}
				/>
				<span class="pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2 text-mut">
					%
				</span>
			</label>
		{/if}
	</div>
{/snippet}

{#snippet num(k: string, label: string, value: number, st = 0.5, disabled = false)}
	<div class="relative min-w-0 flex-1">
		<span
			aria-hidden="true"
			class="pointer-events-none absolute inset-y-0 left-2 flex items-center text-xs text-mut"
		>
			{shortFieldLabel(k, label)}
		</span>
		<input
			type="number"
			class="w-full pr-2 pl-7 text-right tabular-nums"
			aria-label={label}
			value={r2(value)}
			step={st}
			{disabled}
			onchange={(e) => editor.setProp(k, parseFloat(e.currentTarget.value) || 0)}
		/>
	</div>
{/snippet}

{#snippet selRow(k: string, label: string, opts: string[], value: string)}
	<Row {label}>
		<SelectField
			class="w-0 flex-1"
			ariaLabel={label}
			{value}
			options={opts.map((o) => ({ value: o, label: o }))}
			onChange={(v) => editor.setProp(k, v)}
		/>
	</Row>
{/snippet}

{#if editor.edit}
	<div class="mb-1.5 flex flex-wrap gap-1">
		<Btn id="edone" small onclick={() => (editor.edit = null)}>Done</Btn>
		{#if editor.edit.seg != null}
			<Btn id="esdel" small onclick={() => editor.delSeg()}>Delete segment</Btn>
		{:else}
			<Btn id="epdel" small onclick={() => editor.delPt()}>
				{editor.edit.pis && editor.edit.pis.length > 1
					? `Delete ${editor.edit.pis.length} points`
					: 'Delete point'}
			</Btn>
			{#if editor.edit.pis && editor.edit.pis.length > 1}
				<Btn
					id="epfuse"
					small
					title="Merge selected points into one at their center"
					onclick={() => editor.fusePts()}
				>
					Fuse points
				</Btn>
			{/if}
		{/if}
		<Btn id="eclose" small onclick={() => editor.toggleClose()}>Close / open</Btn>
	</div>
{/if}

<h3 class="mt-2 mb-1 font-semibold capitalize first:mt-0">
	{ss.length ? (ss.length > 1 ? `${ss.length} shapes` : one!.type) : 'Default style'}
</h3>

<div class="divide-y divide-line">
	{@render paint('fill', 'Fill', s.fill)}
	{@render paint('stroke', 'Stroke', s.stroke)}
</div>
{@render num('sw', 'Weight', s.sw, 0.25)}
{@render selRow('cap', 'Ends', ['round', 'butt', 'square'], s.cap)}

{#if ss.length}
	<div class="relative min-w-0">
		<span
			aria-hidden="true"
			class="pointer-events-none absolute inset-y-0 left-2 flex items-center text-xs text-mut"
		>
			<IconAngle size={16} />
		</span>
		<input
			aria-label="Rotation in degrees"
			title="Degrees clockwise — [ and ] rotate by 15°, with Shift by 90°"
			type="text"
			class="w-full pr-2 pl-7 text-right tabular-nums"
			placeholder="Mixed"
			value={sameRot ? rotFmt(rots[0]) : ''}
			onchange={(e) => {
				if (e.currentTarget.value !== '') editor.setRot(parseFloat(e.currentTarget.value) || 0);
			}}
		/>
	</div>
	{#if vals.length}
		<div class="mt-3 border-t border-line pt-3">
			<div class="relative">
				<span
					aria-hidden="true"
					class="pointer-events-none absolute inset-y-0 left-2 flex items-center text-mut"
				>
					<IconRadius size={16} />
				</span>
				<input
					type="number"
					id="corner-radius"
					aria-label="Corner radius"
					class="no-spin w-full cursor-ew-resize touch-none pr-2 pl-7 text-right tabular-nums focus:cursor-text"
					min="0"
					step=".25"
					placeholder="Mixed"
					value={same ? r2(vals[0]) : ''}
					title="Drag horizontally or type a radius"
					onpointerdown={(e) => startDrag(e, true)}
					onpointermove={scrub}
					onlostpointercapture={endDrag}
					onchange={(e) => {
						const field = e.currentTarget;
						if (field.value !== '') editor.applyRadius(Math.max(0, field.valueAsNumber));
						const radii = editor.radVals();
						field.value = radii.every((v) => v === radii[0]) ? String(r2(radii[0])) : '';
					}}
				/>
			</div>
		</div>
	{/if}
	{#if smoothVals.length}
		<div class="relative min-w-0">
			<span
				aria-hidden="true"
				class="pointer-events-none absolute inset-y-0 left-2 flex items-center text-xs text-mut"
			>
				S
			</span>
			<input
				type="number"
				aria-label="Smoothing"
				class="w-full pr-2 pl-7 text-right tabular-nums"
				min="0"
				max="100"
				step="5"
				placeholder="Mixed"
				title="Continuous corner curve (%) — 0 = circular arcs, 100 = full squircle"
				value={smoothSame ? smoothPct[0] : ''}
				onchange={(e) => {
					if (e.currentTarget.value !== '')
						editor.applySmooth(
							Math.max(0, Math.min(100, parseFloat(e.currentTarget.value) || 0)) / 100
						);
				}}
			/>
		</div>
	{/if}
{/if}

{#if one && one.type === 'path'}
	{@render selRow('fr', 'Fill rule', ['nonzero', 'evenodd'], one.fr)}
{/if}

{#if one && one.type === 'subtract'}
	<p class="my-1 text-mut">
		Subtract layer: expand it in the Layers list and select a child to edit its position or shape.
	</p>
{/if}

{#if G || combo}
	{#if one && G}
		<div class="grid grid-cols-2 gap-1.5">
			{#each G as k (k)}
				{@render num(k, k, geoVal(k), 0.5)}
			{/each}
		</div>
	{:else if combo}
		<Row label="Bounds">
			<span class="w-0 flex-1 text-sm text-mut">
				x {r2(combo.x)}&nbsp; y {r2(combo.y)}&nbsp; w {r2(combo.w)}&nbsp; h {r2(combo.h)}
			</span>
		</Row>
	{/if}
{/if}

<style>
	.swatch {
		position: relative;
		width: 3.5rem;
		height: 28px;
		border-radius: 6px;
		border: 1px solid var(--line);
		overflow: hidden;
	}
	.swatch.empty {
		background: linear-gradient(-25deg, transparent 48%, #ef7777 49% 51%, transparent 52%);
	}
	.swatch input {
		width: 100%;
		height: 100%;
		opacity: 0;
		cursor: pointer;
	}
	.swatch:focus-within {
		outline: 2px solid var(--acc);
	}
	.opacity {
		appearance: none;
		width: 100%;
		height: 24px;
		padding: 0;
		border: 0;
		cursor: ew-resize;
		touch-action: pan-y;
		background: transparent;
		--track:
			linear-gradient(to right, transparent, var(--paint)),
			repeating-conic-gradient(#343434 0 25%, #555 0 50%) 0 0 / 8px 8px;
	}
	.opacity::-webkit-slider-runnable-track {
		height: 8px;
		border-radius: 8px;
		background: var(--track);
	}
	.opacity::-moz-range-track {
		height: 8px;
		border-radius: 8px;
		background: var(--track);
	}
	.opacity::-webkit-slider-thumb {
		appearance: none;
		margin-top: -3px;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background: var(--panel);
		border: 2px solid white;
		box-shadow: 0 0 0 1px #0008;
	}
	.opacity::-moz-range-thumb {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--panel);
		border: 2px solid white;
		box-shadow: 0 0 0 1px #0008;
	}
</style>
