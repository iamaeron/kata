<script lang="ts">
	import { editor } from '@/core/editor.svelte.ts';
	import { fmtD, mk, moved, parseD, r2, rotated, scaled, shiftRad } from '@/core/geometry.ts';
	import type { Box, Seg, Shape } from '@/core/types.ts';
	import Keylines from './Keylines.svelte';
	import ShapeEl from './ShapeEl.svelte';

	let cv: SVGSVGElement;

	type Pt = { i: number; x: number; y: number };
	let selBoxes = $state<Box[]>([]);
	let handles = $state<{ h: string; x: number; y: number }[]>([]);
	let editMids = $state<Pt[]>([]);
	let editPts = $state<(Pt & { active: boolean })[]>([]);

	type Drag = {
		mode: 'move' | 'scale' | 'rotate' | 'pt' | 'draw';
		a?: number[];
		ra?: number[];
		before?: string;
		orig?: Shape[];
		moved?: boolean;
		h?: string;
		box?: Box;
		pivot?: number[];
		last?: number;
		acc?: number;
		segs?: Seg[];
		big?: boolean;
		b0?: Box | null;
	};
	let drag: Drag | null = null;
	let lastTap: { t: number; x: number; y: number } | null = null;

	function isDoubleClick(p: number[]) {
		const now = performance.now();
		const dbl =
			!!lastTap && now - lastTap.t < 400 && Math.hypot(p[0] - lastTap.x, p[1] - lastTap.y) < 1.2;
		lastTap = dbl ? null : { t: now, x: p[0], y: p[1] };
		return dbl;
	}

	const sig = $derived(
		JSON.stringify({
			shapes: editor.shapes,
			sel: [...editor.sel],
			tool: editor.tool,
			edit: editor.edit,
			draft: editor.draft,
			pen: editor.pen
		})
	);

	$effect(() => {
		void sig;
		measure();
	});

	const CURSORS: Record<string, string> = {
		nw: 'nwse',
		se: 'nwse',
		ne: 'nesw',
		sw: 'nesw',
		n: 'ns',
		s: 'ns',
		e: 'ew',
		w: 'ew'
	};

	const mid = (i: number, p: number[], q: number[]): Pt => ({
		i,
		x: r2((p[0] + q[0]) / 2),
		y: r2((p[1] + q[1]) / 2)
	});

	const angDeg = (p: number[], c: number[]) => (Math.atan2(p[1] - c[1], p[0] - c[0]) * 180) / Math.PI;
	const wrapDeg = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

	/** Where to draw the rotation grip, kept inside the 24×24 canvas. */
	const rotAt = $derived.by(() => {
		const b = editor.box;
		if (!b) return null;
		const gap = 0.9;
		if (b.y - gap >= 0) return { x: b.x + b.w / 2, y: b.y - gap, edgeY: b.y };
		if (b.y + b.h + gap <= 24) return { x: b.x + b.w / 2, y: b.y + b.h + gap, edgeY: b.y + b.h };
		return { x: b.x + b.w / 2, y: 0.5, edgeY: b.y };
	});

	/** Screen-space bbox of a shape, mapped back into canvas (viewBox) units. */
	function boxOf(n: SVGGraphicsElement): Box | null {
		const root = cv?.getScreenCTM();
		const m = n.getScreenCTM();
		if (!root || !m) return null;
		const b = n.getBBox();
		const t = root.inverse().multiply(m);
		const pts = [
			[b.x, b.y],
			[b.x + b.width, b.y],
			[b.x, b.y + b.height],
			[b.x + b.width, b.y + b.height]
		].map(([x, y]) => new DOMPoint(x, y).matrixTransform(t));
		const xs = pts.map((q) => q.x),
			ys = pts.map((q) => q.y);
		const x = Math.min(...xs),
			y = Math.min(...ys);
		return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
	}

	function measure() {
		if (!cv) return;
		const map = new Map<string, Box>();
		cv.querySelectorAll<SVGGraphicsElement>('.sh[data-id]').forEach((n) => {
			const q = boxOf(n);
			if (q) map.set(n.dataset.id!, q);
		});

		const boxes: Box[] = [];
		if (editor.sel.size > 1) {
			// One frame around the combined outer dimension of the selection.
			let x1 = 1e9,
				y1 = 1e9,
				x2 = -1e9,
				y2 = -1e9;
			editor.sel.forEach((id) => {
				const q = map.get(id);
				if (!q) return;
				x1 = Math.min(x1, q.x);
				y1 = Math.min(y1, q.y);
				x2 = Math.max(x2, q.x + q.w);
				y2 = Math.max(y2, q.y + q.h);
			});
			if (x1 < 1e9)
				boxes.push({ x: x1 - 0.2, y: y1 - 0.2, w: x2 - x1 + 0.4, h: y2 - y1 + 0.4 });
		} else {
			editor.sel.forEach((id) => {
				const q = map.get(id);
				if (q) boxes.push({ x: q.x - 0.2, y: q.y - 0.2, w: q.w + 0.4, h: q.h + 0.4 });
			});
		}
		selBoxes = boxes;

		editor.box = null;
		handles = [];
		if (editor.tool === 'select' && !editor.draft && !editor.edit) {
			let x1 = 1e9,
				y1 = 1e9,
				x2 = -1e9,
				y2 = -1e9;
			editor.sel.forEach((id) => {
				const q = map.get(id);
				if (!q) return;
				x1 = Math.min(x1, q.x);
				y1 = Math.min(y1, q.y);
				x2 = Math.max(x2, q.x + q.w);
				y2 = Math.max(y2, q.y + q.h);
			});
			if (x1 < 1e9) {
				editor.box = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
				handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((h) => {
					const cx = h.includes('w') ? x1 : h.includes('e') ? x2 : (x1 + x2) / 2;
					const cy = h.includes('n') ? y1 : h.includes('s') ? y2 : (y1 + y2) / 2;
					return { h, x: cx, y: cy };
				});
			}
		}

		const es = editor.editShape;
		if (!es || !es.d) {
			editMids = [];
			editPts = [];
			return;
		}
		const a = parseD(es.d);
		const mids: Pt[] = [];
		let st: number[] | null = null;
		let pv: number[] | null = null;
		a.forEach((g, i) => {
			if (g.c === 'Z') {
				if (pv && st && (pv[0] !== st[0] || pv[1] !== st[1])) mids.push(mid(i, pv, st));
				pv = st;
				return;
			}
			if (g.c === 'M') st = g.p!;
			else if (g.c === 'L' && pv) mids.push(mid(i, pv, g.p!));
			pv = g.p!;
		});
		editMids = mids;
		editPts = a.flatMap((g, i) =>
			g.p ? [{ i, x: g.p[0], y: g.p[1], active: editor.edit!.pi === i }] : []
		);
	}

	/* ---------- pointer geometry ---------- */
	function rawPt(e: PointerEvent): number[] {
		const m = cv.getScreenCTM();
		if (!m) return [0, 0];
		const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
		return [p.x, p.y];
	}

	function pt(e: PointerEvent): number[] {
		const p = rawPt(e);
		const q = editor.step && !e.altKey ? editor.step : 0.01;
		return [r2(Math.round(p[0] / q) * q), r2(Math.round(p[1] / q) * q)];
	}

	function bboxOf(ids: string[]): Box | null {
		let x1 = 1e9,
			y1 = 1e9,
			x2 = -1e9,
			y2 = -1e9;
		ids.forEach((id) => {
			const n = cv.querySelector(`.sh[data-id="${id}"]`);
			if (!n) return;
			const q = boxOf(n as SVGGraphicsElement);
			if (!q) return;
			x1 = Math.min(x1, q.x);
			y1 = Math.min(y1, q.y);
			x2 = Math.max(x2, q.x + q.w);
			y2 = Math.max(y2, q.y + q.h);
		});
		return x1 < 1e9 ? { x: x1, y: y1, w: x2 - x1, h: y2 - y1 } : null;
	}

	function onPointerDown(e: PointerEvent) {
		if (e.button) return;
		const p = pt(e);
		const dbl = isDoubleClick(p);
		cv.setPointerCapture(e.pointerId);
		const target = e.target as HTMLElement;

		if (editor.tool === 'pen') {
			if (!editor.pen) editor.pen = { pts: [] };
			const P = editor.pen.pts;
			if (dbl && P.length >= 2) {
				editor.penEnd(false);
				return;
			}
			if (P.length >= 3 && Math.hypot(p[0] - P[0][0], p[1] - P[0][1]) < 0.6) {
				editor.penEnd(true);
				return;
			}
			P.push(p);
			return;
		}

		if (editor.tool === 'select') {
			if (editor.edit) {
				const d = target.dataset || {};
				const tn = target.closest?.('[data-id]') as HTMLElement | null;
				if (d.pi !== undefined) {
					editor.edit.pi = +d.pi;
					drag = {
						mode: 'pt',
						before: JSON.stringify(editor.icons),
						segs: parseD(editor.editShape!.d!),
						moved: false
					};
					return;
				}
				if (d.ins !== undefined) {
					const before = JSON.stringify(editor.icons);
					const s = editor.editShape!;
					const a = parseD(s.d!);
					const i = +d.ins;
					a.splice(i, 0, { c: 'L', p: [+(d.x ?? 0), +(d.y ?? 0)] });
					editor.edit.pi = i;
					s.rad = shiftRad(s.rad, i, 1);
					s.d = fmtD(a);
					drag = { mode: 'pt', before, segs: a, moved: true };
					return;
				}
				if (tn && tn.dataset.id === editor.edit.id) return;
				editor.edit = null;
			}

			const hd = target.dataset?.h;
			if (hd === 'rot' && editor.box) {
				const B = editor.box;
				const c = [B.x + B.w / 2, B.y + B.h / 2];
				drag = {
					mode: 'rotate',
					box: B,
					pivot: c,
					last: angDeg(p, c),
					acc: 0,
					before: JSON.stringify(editor.icons),
					orig: editor.selShapes.map((s) => ({ ...s })),
					moved: false
				};
				return;
			}
			if (hd && editor.box) {
				drag = {
					mode: 'scale',
					h: hd,
					a: p,
					box: editor.box,
					before: JSON.stringify(editor.icons),
					orig: editor.selShapes.map((s) => ({ ...s })),
					moved: false
				};
				return;
			}

			const t = target.closest?.('[data-id]') as HTMLElement | null;
			const id = t?.dataset.id;
			if (id && dbl && !e.shiftKey) {
				editor.editPts(id);
				return;
			}
			if (id) {
				if (e.shiftKey) {
					if (editor.sel.has(id)) editor.sel.delete(id);
					else editor.sel.add(id);
				} else if (!editor.sel.has(id)) editor.setSel([id]);
				drag = {
					mode: 'move',
					a: p,
					ra: rawPt(e),
					before: JSON.stringify(editor.icons),
					orig: editor.shapes.filter((s) => editor.sel.has(s.id)).map((s) => ({ ...s })),
					moved: false
				};
			} else if (!e.shiftKey) editor.sel.clear();
			return;
		}

		drag = { mode: 'draw', a: p, big: false };
	}

	function onPointerMove(e: PointerEvent) {
		const p = pt(e);
		editor.cursor = p;
		if (editor.pen) return;
		if (!drag) return;

		if (drag.mode === 'pt') {
			const s = editor.editShape!;
			drag.segs![editor.edit!.pi!].p = p;
			s.d = fmtD(drag.segs!);
			drag.moved = true;
			return;
		}

		if (drag.mode === 'scale') {
			const B = drag.box!;
			const h = drag.h!;
			const m = 0.5;
			let x1 = B.x,
				x2 = B.x + B.w,
				y1 = B.y,
				y2 = B.y + B.h;
			if (h.includes('e')) x2 = Math.max(p[0], x1 + m);
			if (h.includes('w')) x1 = Math.min(p[0], x2 - m);
			if (h.includes('s')) y2 = Math.max(p[1], y1 + m);
			if (h.includes('n')) y1 = Math.min(p[1], y2 - m);
			let sx = B.w > 0.001 ? (x2 - x1) / B.w : 1;
			let sy = B.h > 0.001 ? (y2 - y1) / B.h : 1;
			if (e.shiftKey && h.length === 2) {
				const k = Math.max(sx, sy);
				sx = sy = k;
				if (h.includes('e')) x2 = x1 + B.w * k;
				else x1 = x2 - B.w * k;
				if (h.includes('s')) y2 = y1 + B.h * k;
				else y1 = y2 - B.h * k;
			}
			drag.moved = true;
			const arr = editor.shapes;
			drag.orig!.forEach((o) => {
				const i = arr.findIndex((s) => s.id === o.id);
				if (i >= 0) arr[i] = scaled(o, B.x, B.y, sx, sy, x1, y1);
			});
			return;
		}

		if (drag.mode === 'rotate') {
			const pivot = drag.pivot!;
			const ang = angDeg(p, pivot);
			drag.acc = (drag.acc ?? 0) + wrapDeg(ang - drag.last!);
			drag.last = ang;
			let delta = drag.acc;
			if (e.shiftKey) delta = Math.round(delta / 15) * 15;
			drag.moved = Math.abs(delta) > 0.01;
			const arr = editor.shapes;
			drag.orig!.forEach((o) => {
				const i = arr.findIndex((s) => s.id === o.id);
				if (i >= 0) arr[i] = rotated(o, delta, pivot);
			});
			return;
		}

		if (drag.mode === 'move') {
			const rp = rawPt(e);
			let dx = rp[0] - drag.ra![0];
			let dy = rp[1] - drag.ra![1];
			if (Math.abs(dx) + Math.abs(dy) > 0.05) drag.moved = true;
			if (!drag.moved) return;
			const q = editor.step && !e.altKey ? editor.step : 0;
			const b = q && (drag.b0 || (drag.b0 = bboxOf(drag.orig!.map((o) => o.id))));
			if (q) {
				const f = (v: number, w: number) =>
					[v, v + w].map((x) => Math.round(x / q) * q - x).sort((m, n) => Math.abs(m) - Math.abs(n))[0];
				if (b) {
					dx += f(b.x + dx, b.w);
					dy += f(b.y + dy, b.h);
				} else {
					dx = Math.round(dx / q) * q;
					dy = Math.round(dy / q) * q;
				}
			}
			dx = r2(dx);
			dy = r2(dy);
			const arr = editor.shapes;
			drag.orig!.forEach((o) => {
				const i = arr.findIndex((s) => s.id === o.id);
				if (i >= 0) arr[i] = moved(o, dx, dy);
			});
			return;
		}

		let [x0, y0] = drag.a!;
		let [x1, y1] = p;
		if (e.shiftKey && editor.tool !== 'line') {
			const d = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
			x1 = x0 + (x1 < x0 ? -d : d);
			y1 = y0 + (y1 < y0 ? -d : d);
		}
		const g =
			editor.tool === 'line'
				? { x1: x0, y1: y0, x2: x1, y2: y1 }
				: { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
		editor.draft = mk(editor.tool as Shape['type'], g, editor.style);
		drag.big = Math.hypot(x1 - x0, y1 - y0) >= 0.5;
	}

	function endDrag() {
		if (!drag) return;
		if (
			(drag.mode === 'move' ||
				drag.mode === 'scale' ||
				drag.mode === 'rotate' ||
				drag.mode === 'pt') &&
			drag.moved
		) {
			editor.undoStack.push(drag.before!);
			editor.redoStack = [];
			editor.persist();
		}
		if (drag.mode === 'draw' && editor.draft && drag.big) {
			editor.undoStack.push(JSON.stringify(editor.icons));
			editor.redoStack = [];
			editor.shapes.push(editor.draft);
			editor.setSel([editor.draft.id]);
			editor.tool = 'select';
			editor.persist();
		}
		editor.draft = null;
		drag = null;
	}

	const penPoints = $derived(
		(editor.pen?.pts ?? [])
			.concat(editor.cursor ? [editor.cursor] : [])
			.map((q) => q.join(','))
			.join(' ')
	);
</script>

<svg
	bind:this={cv}
	id="cv"
	viewBox="0 0 24 24"
	aria-label="Icon canvas"
	role="application"
	class="box-content block aspect-square w-[min(100%,600px)] touch-none select-none rounded border border-line bg-cv text-ink {editor.tool !==
	'select'
		? 'cursor-crosshair'
		: ''}"
	onpointerdown={onPointerDown}
	onpointermove={onPointerMove}
	onpointerup={endDrag}
	onpointercancel={endDrag}
>
	<defs>
		<pattern id="g" width="1" height="1" patternUnits="userSpaceOnUse">
			<path d="M1 0H0V1" fill="none" stroke="var(--grid)" stroke-width=".04" />
		</pattern>
	</defs>
	<rect width="24" height="24" fill="url(#g)" />
	<rect
		x="2"
		y="2"
		width="20"
		height="20"
		fill="none"
		stroke="var(--key)"
		stroke-width=".06"
		stroke-dasharray=".3 .3"
	/>
	<path d="M12 0V24M0 12H24" stroke="var(--key)" stroke-width=".04" />
	{#if editor.keys}
		<Keylines />
	{/if}

	{#each editor.shapes as s (s.id)}
		<ShapeEl {s} mode="ed" />
	{/each}
	{#each editor.shapes as s (s.id)}
		<ShapeEl {s} mode="hit" />
	{/each}

	{#if editor.draft}
		<ShapeEl s={editor.draft} />
	{/if}

	{#if !editor.shapes.length && !editor.draft && !editor.pen}
		<text x="12" y="12.4" text-anchor="middle" font-size=".9" fill="var(--mut)"
			>Pick a tool and draw here</text
		>
	{/if}

	{#if editor.pen}
		<polyline points={penPoints} fill="none" stroke="var(--acc)" stroke-width=".15" />
		{#each editor.pen.pts as q, i (i)}
			<circle cx={q[0]} cy={q[1]} r=".25" fill="var(--acc)" />
		{/each}
	{/if}

	{#each selBoxes as b, i (i)}
		<rect
			x={b.x}
			y={b.y}
			width={b.w}
			height={b.h}
			fill="none"
			stroke="var(--acc)"
			stroke-width=".08"
			stroke-dasharray=".25 .15"
			pointer-events="none"
		/>
	{/each}

	{#each handles as h, i (i)}
		<rect
			class="hd"
			data-h={h.h}
			x={h.x - 0.25}
			y={h.y - 0.25}
			width=".5"
			height=".5"
			fill="var(--cv)"
			stroke="var(--acc)"
			stroke-width=".1"
			style="cursor:{CURSORS[h.h]}-resize"
		/>
	{/each}

	{#if rotAt}
		<line
			x1={rotAt.x}
			y1={rotAt.edgeY}
			x2={rotAt.x}
			y2={rotAt.y}
			stroke="var(--acc)"
			stroke-width=".06"
			pointer-events="none"
		/>
		<circle
			class="hd"
			data-h="rot"
			cx={rotAt.x}
			cy={rotAt.y}
			r=".38"
			fill="var(--cv)"
			stroke="var(--acc)"
			stroke-width=".1"
			style="cursor:grab"
		>
			<title>Drag to rotate — hold Shift to snap to 15°</title>
		</circle>
	{/if}

	{#each editMids as m, i (i)}
		<circle
			data-ins={m.i}
			data-x={m.x}
			data-y={m.y}
			cx={m.x}
			cy={m.y}
			r=".2"
			fill="var(--cv)"
			stroke="var(--acc)"
			stroke-width=".06"
			opacity=".7"
			style="cursor:copy"
		/>
	{/each}

	{#each editPts as p, i (i)}
		<circle
			class="pt"
			data-pi={p.i}
			cx={p.x}
			cy={p.y}
			r=".35"
			fill={p.active ? 'var(--acc)' : 'var(--cv)'}
			stroke="var(--acc)"
			stroke-width=".1"
			style="cursor:move"
		/>
	{/each}
</svg>
