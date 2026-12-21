<script lang="ts">
	import { commitExpression, expressionKeys } from '@/core/expressions';
	import IconScale from '@/assets/icons/icon-scale.svelte';
	import IconAngle from '@/assets/icons/icon-angle.svelte';
	import IconStrokeWidth from '@/assets/icons/icon-stroke-width.svelte';
	import IconRadius from '@/assets/icons/icon-radius.svelte';
	import { editor } from '@/core/editor.svelte.ts';
	import { boundsOf, boundsOfMany, r2 } from '@/core/geometry.ts';
	import type { Shape, ShapeType } from '@/core/types.ts';
	import PaintField from './PaintField.svelte';
	import Btn from './ui/Btn.svelte';
	import Row from './ui/Row.svelte';
	import SelectField from './ui/SelectField.svelte';

	const ss = $derived(editor.selShapes);
	const one = $derived(ss.length === 1 ? ss[0] : null);
	const multi = $derived(ss.length > 1);
	const paintSource = (shape: Shape): Shape =>
		shape.type === 'group' && shape.children?.length ? paintSource(shape.children[0]) : shape;
	const s = $derived(ss[0] ? paintSource(ss[0]) : editor.style);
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
	let scrubbed = false;
	let drag: {
		id: number;
		x: number;
		value: number;
		kind: 'radius' | 'stroke' | 'smoothing' | 'x' | 'y' | 'w' | 'h';
		moved: boolean;
	} | null = null;

	function startDrag(
		e: PointerEvent,
		kind: 'radius' | 'stroke' | 'smoothing' | 'x' | 'y' | 'w' | 'h' = 'radius'
	) {
		if (drag || e.button !== 0 || !e.isPrimary) return;
		scrubbed = false;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		drag = {
			id: e.pointerId,
			x: e.clientX,
			value:
				kind === 'smoothing'
					? (smoothPct[0] ?? 0)
					: kind === 'stroke'
						? s.sw
						: kind === 'radius'
							? vals[0]
							: geoVal(kind),
			kind,
			moved: false
		};
		editor.beginPropertyDrag();
	}

	function scrub(e: PointerEvent) {
		if (!drag || drag.id !== e.pointerId) return;
		const dx = e.clientX - drag.x;
		if (!drag.moved && Math.abs(dx) < 3) return;
		drag.moved = true;
		scrubbed = true;
		const next = r2(
			drag.value +
				Math.round(dx / 4) * (drag.kind === 'smoothing' ? 1 : drag.kind === 'stroke' ? 0.05 : 0.25)
		);
		const value =
			drag.kind === 'x' || drag.kind === 'y'
				? next
				: Math.max(
						(drag.kind === 'w' || drag.kind === 'h') && one?.type !== 'ellipse' ? 0.01 : 0,
						next
					);
		if (drag.kind === 'smoothing') editor.applySmooth(Math.min(100, value) / 100);
		else if (drag.kind === 'stroke') editor.setProp('sw', value);
		else if (drag.kind === 'radius') editor.applyRadius(value);
		else editor.setProp(drag.kind, value);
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
	const shortFieldLabel = (k: string, label: string) =>
		({ sw: 'W', x: 'x', y: 'y', w: 'w', h: 'h', x1: 'x₁', y1: 'y₁', x2: 'x₂', y2: 'y₂' })[k] ??
		label.charAt(0).toUpperCase();
</script>

<svelte:window onpointerup={endDrag} onpointercancel={endDrag} onblur={() => endDrag()} />

{#snippet num(k: string, label: string, value: number, st = 0.5, disabled = false)}
	<div class="relative min-w-0 flex-1">
		<span
			aria-hidden="true"
			class="pointer-events-none absolute inset-y-0 left-2 flex items-center text-xs text-mut"
		>
			{#if k === 'sw'}<IconStrokeWidth size={16} />{:else}{shortFieldLabel(k, label)}{/if}
		</span>
		<input
			onclick={(e) => {
				if (!scrubbed) e.currentTarget.select();
			}}
			id={k === 'sw' ? 'stroke-width' : `prop-${k}`}
			type="text"
			onpointerdown={(e) => {
				if (k === 'sw') startDrag(e, 'stroke');
				else if (k === 'x' || k === 'y' || k === 'w' || k === 'h') startDrag(e, k);
			}}
			onpointermove={scrub}
			onlostpointercapture={endDrag}
			onkeydown={expressionKeys}
			class="h-7 w-full pr-2 pl-7 text-right tabular-nums {['sw', 'x', 'y', 'w', 'h'].includes(k)
				? 'cursor-ew-resize touch-none'
				: ''}"
			aria-label={label}
			value={r2(value)}
			{disabled}
			onchange={(e) =>
				commitExpression(e.currentTarget, value, (n) =>
					editor.setProp(k, k === 'sw' ? Math.max(0, n) : n)
				)}
		/>
	</div>
{/snippet}

{#snippet selRow(k: string, label: string, opts: string[], value: string)}
	<Row {label}>
		<SelectField
			class="w-0 flex-1"
			triggerClass="h-7 border-0"
			ariaLabel={label}
			{value}
			options={opts.map((o) => ({ value: o, label: o }))}
			onChange={(v) => editor.setProp(k, v)}
		/>
	</Row>
{/snippet}

<div class="space-y-3">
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

	<section class="rounded-lg bg-white/[0.035] p-3" aria-label="Element properties">
		<h3 class="font-semibold capitalize">
			{ss.length
				? ss.length > 1
					? `${ss.length} shapes`
					: one!.name || one!.type
				: 'Default style'}
		</h3>

		{#if ss.length}
			<div class="mt-3 grid grid-cols-2 gap-2" aria-label="Dimensions and transform">
				{#if one && G}
					{#each G as k (k)}
						{@render num(k, k, geoVal(k), 0.5)}
					{/each}
				{:else if combo}
					{#each ['x', 'y', 'w', 'h'] as k}
						<div class="relative min-w-0">
							<span
								aria-hidden="true"
								class="pointer-events-none absolute inset-y-0 left-2 flex items-center text-xs text-mut"
							>
								{k}
							</span>
							<input
								type="text"
								readonly
								aria-label={'Selection ' + k}
								class="h-7 w-full pr-2 pl-7 text-right tabular-nums"
								onclick={(e) => e.currentTarget.select()}
								value={r2(combo[k as keyof typeof combo])}
							/>
						</div>
					{/each}
				{/if}
				<div class="relative min-w-0">
					<label
						for="selection-scale"
						class="absolute inset-y-0 left-2 flex items-center text-xs text-mut"
					>
						<IconScale size={16} />
					</label>
					<input
						id="selection-scale"
						type="text"
						aria-label="Scale selection percentage"
						title="Scale the whole selection proportionally. 50 halves its size, 200 doubles it."
						class="h-7 w-full pr-6 pl-7 text-right tabular-nums"
						value="100"
						onclick={(e) => e.currentTarget.select()}
						onkeydown={expressionKeys}
						onchange={(e) => {
							commitExpression(e.currentTarget, 100, (n) => editor.scaleSelection(n));
							e.currentTarget.value = '100';
						}}
					/>
					<span class="pointer-events-none absolute inset-y-0 right-2 flex items-center text-mut">
						%
					</span>
				</div>
				<div class="relative min-w-0">
					<span
						aria-hidden="true"
						class="pointer-events-none absolute inset-y-0 left-2 flex items-center text-xs text-mut"
					>
						<IconAngle size={16} />
					</span>
					<input
						onclick={(e) => {
							if (
								!['corner-radius', 'stroke-width', 'corner-smoothing'].includes(
									e.currentTarget.id
								) ||
								!scrubbed
							)
								e.currentTarget.select();
						}}
						aria-label="Angle in degrees"
						title="Degrees clockwise — [ and ] rotate by 15°, with Shift by 90°"
						type="text"
						onkeydown={expressionKeys}
						class="h-7 w-full pr-6 pl-7 text-right tabular-nums"
						placeholder="Mixed"
						value={sameRot ? rotFmt(rots[0]) : ''}
						onchange={(e) => {
							commitExpression(e.currentTarget, sameRot ? rots[0] : NaN, (n) => editor.setRot(n));
						}}
					/>
					<span
						aria-hidden="true"
						class="pointer-events-none absolute inset-y-0 right-2 flex items-center text-mut"
					>
						°
					</span>
				</div>
			</div>
		{/if}
	</section>
	<section class="rounded-lg bg-white/[0.035] p-3" aria-label="Fill">
		<PaintField kind="fill" label="Fill" value={s.fill} opacity={s.fillOpacity ?? 1} />
	</section>
	<section class="space-y-3 rounded-lg bg-white/[0.035] p-3" aria-label="Stroke">
		<PaintField kind="stroke" label="Stroke" value={s.stroke} opacity={s.strokeOpacity ?? 1}>
			<div class="w-14 shrink-0">
				{@render num('sw', 'Stroke width', s.sw, 0.25)}
			</div>
		</PaintField>
		{@render selRow('cap', 'Ends', ['round', 'butt', 'square'], s.cap)}
	</section>

	{#if ss.length && (vals.length || smoothVals.length)}
		<section class="space-y-2.5 rounded-lg bg-white/[0.035] p-3" aria-label="Corner">
			<h3 class="font-medium">Corner</h3>
			<div class="grid grid-cols-2 gap-2">
				{#if vals.length}
					<div class="relative min-w-0">
						<span
							aria-hidden="true"
							class="pointer-events-none absolute inset-y-0 left-2 flex items-center text-mut"
						>
							<IconRadius size={16} />
						</span>
						<input
							onclick={(e) => {
								if (
									!['corner-radius', 'stroke-width', 'corner-smoothing'].includes(
										e.currentTarget.id
									) ||
									!scrubbed
								)
									e.currentTarget.select();
							}}
							type="text"
							onkeydown={expressionKeys}
							id="corner-radius"
							aria-label="Corner radius"
							class="no-spin h-7 w-full cursor-ew-resize touch-none pr-2 pl-7 text-right tabular-nums"
							placeholder="Mixed"
							value={same ? r2(vals[0]) : ''}
							title="Drag horizontally or type a radius"
							onpointerdown={(e) => startDrag(e, 'radius')}
							onpointermove={scrub}
							onlostpointercapture={endDrag}
							onchange={(e) => {
								const field = e.currentTarget;
								commitExpression(field, same ? vals[0] : NaN, (n) =>
									editor.applyRadius(Math.max(0, n))
								);
								const radii = editor.radVals();
								field.value = radii.every((v) => v === radii[0]) ? String(r2(radii[0])) : '';
							}}
						/>
					</div>
				{/if}

				<div class="relative min-w-0">
					<span
						aria-hidden="true"
						class="pointer-events-none absolute inset-y-0 left-2 flex items-center text-xs text-mut"
					>
						S
					</span>
					<input
						onclick={(e) => {
							if (
								!['corner-radius', 'stroke-width', 'corner-smoothing'].includes(
									e.currentTarget.id
								) ||
								!scrubbed
							)
								e.currentTarget.select();
						}}
						type="text"
						onkeydown={expressionKeys}
						aria-label="Smoothing"
						id="corner-smoothing"
						onpointerdown={(e) => startDrag(e, 'smoothing')}
						onpointermove={scrub}
						onlostpointercapture={endDrag}
						class="h-7 w-full cursor-ew-resize touch-none pr-6 pl-7 text-right tabular-nums disabled:cursor-default disabled:opacity-40"
						disabled={!smoothVals.length}
						placeholder="Mixed"
						title={smoothVals.length
							? 'Continuous corner curve (%) — 0 = circular arcs, 100 = full squircle'
							: 'Smoothing is available for rounded path corners'}
						value={!smoothVals.length ? 0 : smoothSame ? smoothPct[0] : ''}
						onchange={(e) => {
							commitExpression(e.currentTarget, smoothSame ? smoothPct[0] : NaN, (n) =>
								editor.applySmooth(Math.max(0, Math.min(100, n)) / 100)
							);
						}}
					/>
					<span
						aria-hidden="true"
						class="pointer-events-none absolute inset-y-0 right-2 flex items-center text-mut"
					>
						%
					</span>
				</div>
			</div>
		</section>
	{/if}

	{#if one && one.type === 'path'}
		<section class="rounded-lg bg-white/[0.035] p-3" aria-label="Path options">
			{@render selRow('fr', 'Fill rule', ['nonzero', 'evenodd'], one.fr)}
		</section>
	{/if}

	{#if one && one.type === 'subtract'}
		<p class="my-1 text-mut">
			Subtract layer: expand it in the Layers list and select a child to edit its position or shape.
		</p>
	{/if}
</div>
