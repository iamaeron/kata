<script lang="ts">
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
	// Multiple picked points: only editable when every one shares the same radius.
	const multiPts = $derived((editor.edit?.pis?.length ?? 0) > 1);
	const mixedPts = $derived(multiPts && !same);
	const rots = $derived(ss.map((x) => r2(x.rot ?? 0)));
	// Display rotation as a fixed `00.0` style (always one decimal, zero-padded).
	const rotFmt = (v: number) => {
		const sign = v < 0 ? '-' : '';
		return sign + Math.abs(v).toFixed(1).padStart(4, '0');
	};
	const sameRot = $derived(rots.length > 0 && rots.every((v) => v === rots[0]));
	const isCustom = (v: string) => v !== 'none' && v !== 'currentColor';
	const colorOf = (v: string) => (isCustom(v) && /^#[0-9a-f]{6}$/i.test(v) ? v : '#fab283');
	const paintOptions = [
		{ value: 'none', label: 'None' },
		{ value: 'currentColor', label: 'Icon color' },
		{ value: 'custom', label: 'Custom' }
	];
</script>

{#snippet paint(k: string, label: string, value: string)}
	{@const opacity = k === 'fill' ? (s.fillOpacity ?? 1) : (s.strokeOpacity ?? 1)}
	<div class="my-1 flex items-center gap-1">
		<span class="w-14 shrink-0 text-mut">{label}</span>
		<SelectField
			class="w-0 flex-1"
			ariaLabel={`${label} paint`}
			value={isCustom(value) ? 'custom' : value}
			options={paintOptions}
			onChange={(v) => {
				editor.setProp(k, v === 'custom' ? colorOf(value) : v);
			}}
		/>
		<input
			type="color"
			aria-label={`${label} color`}
			value={colorOf(value)}
			onchange={(e) => editor.setProp(k, e.currentTarget.value)}
		/>
		<input
			type="number"
			class="no-spin w-10 shrink-0"
			min="0"
			max="100"
			step="1"
			aria-label={`${label} opacity`}
			title={`${label} opacity (%)`}
			value={Math.round(opacity * 100)}
			onchange={(e) => {
				const n = Math.max(0, Math.min(100, parseFloat(e.currentTarget.value) || 0));
				editor.setProp(k + 'Opacity', n / 100);
			}}
		/>
	</div>
{/snippet}

{#snippet num(k: string, label: string, value: number, st = 0.5, disabled = false)}
	<Row {label}>
		<input
			type="number"
			class="w-0 flex-1"
			value={r2(value)}
			step={st}
			{disabled}
			onchange={(e) => editor.setProp(k, parseFloat(e.currentTarget.value) || 0)}
		/>
	</Row>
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

<h3 class="mt-3.5 mb-1.5 text-[13px] font-bold first:mt-0">
	{ss.length ? (ss.length > 1 ? `${ss.length} shapes` : one!.type) : 'Default style'}
</h3>

{@render paint('fill', 'Fill', s.fill)}
{@render paint('stroke', 'Stroke', s.stroke)}
{@render num('sw', 'Weight', s.sw, 0.25)}
{@render selRow('cap', 'Ends', ['round', 'butt', 'square'], s.cap)}

{#if ss.length}
	<Row label="Rotate">
		<input
			aria-label="Rotation in degrees"
			title="Degrees clockwise — [ and ] rotate by 15°, with Shift by 90°"
			type="text"
			class="w-0 flex-1"
			placeholder="Mixed"
			value={sameRot ? rotFmt(rots[0]) : ''}
			onchange={(e) => {
				if (e.currentTarget.value !== '') editor.setRot(parseFloat(e.currentTarget.value) || 0);
			}}
		/>
	</Row>
	{#if !vals.length}
		<Row label="Radius">
			<input disabled placeholder="n/a" title="No corners can be rounded here" />
		</Row>
	{:else}
		<Row label="Radius">
			<input
				type="number"
				class="w-0 flex-1"
				min="0"
				step=".5"
				placeholder="Mixed"
				title={mixedPts ? 'Selected points have different radii' : 'Corner radius'}
				value={same ? r2(vals[0]) : ''}
				disabled={mixedPts}
				onchange={(e) => {
					if (e.currentTarget.value !== '')
						editor.applyRadius(Math.max(0, parseFloat(e.currentTarget.value) || 0));
				}}
			/>
		</Row>
		<p class="my-1 text-mut">
			{#if (editor.edit?.pis?.length ?? 0) > 1}
				Applies to the selected points.
			{:else if editor.edit && editor.edit.pi != null}
				Applies to the selected point.
			{:else}
				Applies to every corner.
			{/if}
		</p>
	{/if}
	{#if smoothVals.length}
		<Row label="Smoothing">
			<input
				type="number"
				class="w-0 flex-1"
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
		</Row>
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
		{#each G as k (k)}
			{@render num(k, k, geoVal(k), 0.5)}
		{/each}
	{:else if combo}
		<Row label="Bounds">
			<span class="w-0 flex-1 text-sm text-mut">
				x {r2(combo.x)}&nbsp; y {r2(combo.y)}&nbsp; w {r2(combo.w)}&nbsp; h {r2(combo.h)}
			</span>
		</Row>
	{/if}
{/if}
