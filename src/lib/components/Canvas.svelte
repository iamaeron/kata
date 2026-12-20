<script lang="ts">
	import { splitSegment, formatSplitPath } from '@/core/split-segment';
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
	let editSegs = $state<{ i: number; d: string }[]>([]);
	let guides = $state<{ x1: number; y1: number; x2: number; y2: number }[]>([]);
	let marquee = $state<Box | null>(null);

	type GuideMatch = { axis: 'x' | 'y'; pos: number; min: number; max: number };

	type Drag = {
		mode: 'move' | 'scale' | 'rotate' | 'pt' | 'draw' | 'marquee';
		base?: string[];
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
		pts?: number[];
		origPts?: { i: number; x: number; y: number }[];
		grabbed?: number;
		big?: boolean;
		b0?: Box | null;
		targets?: Box[];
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

	const angDeg = (p: number[], c: number[]) =>
		(Math.atan2(p[1] - c[1], p[0] - c[0]) * 180) / Math.PI;
	const wrapDeg = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
	// Keep the canvas a multiple of all grid sizes (16, 24, 32) so every grid
	// line and integer shape coordinate lands on a whole CSS pixel (576px).
	const CANVAS_PX = 576;
	const ui = $derived(editor.grid / 24);
	const keyInset = $derived(Math.round((2 * editor.grid) / 24));

	/** Where to draw the rotation grip, kept inside the canvas. */
	const rotAt = $derived.by(() => {
		const b = editor.box;
		if (!b) return null;
		const gap = 0.9 * ui;
		const G = editor.grid;
		if (b.y - gap >= 0) return { x: b.x + b.w / 2, y: b.y - gap, edgeY: b.y };
		if (b.y + b.h + gap <= G) return { x: b.x + b.w / 2, y: b.y + b.h + gap, edgeY: b.y + b.h };
		return { x: b.x + b.w / 2, y: 0.5 * ui, edgeY: b.y };
	});

	/** Bbox of a shape in canvas coordinates (viewBox units = the icon's grid units). */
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
			if (x1 < 1e9) boxes.push({ x: x1 - 0.2, y: y1 - 0.2, w: x2 - x1 + 0.4, h: y2 - y1 + 0.4 });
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
			editSegs = [];
			return;
		}
		const a = parseD(es.d);
		const mids: Pt[] = [];
		const segs: { i: number; d: string }[] = [];
		let st: number[] | null = null;
		let pv: number[] | null = null;
		a.forEach((g, i) => {
			if (g.c === 'Z') {
				if (pv && st && (pv[0] !== st[0] || pv[1] !== st[1])) {
					mids.push(mid(i, pv, st));
					segs.push({ i, d: `M ${pv[0]} ${pv[1]} L ${st[0]} ${st[1]}` });
				}
				pv = st;
				return;
			}
			if (g.c === 'M') {
				st = g.p!;
				pv = g.p!;
				return;
			}
			if (!pv) return;
			const p = g.p!;
			const halves = splitSegment(pv, g);
			if (halves) mids.push({ i, x: halves[0].p![0], y: halves[0].p![1] });
			segs.push({
				i,
				d:
					g.c === 'A'
						? `M ${pv[0]} ${pv[1]} A ${g.a!.join(' ')} ${p[0]} ${p[1]}`
						: g.c === 'C'
							? `M ${pv[0]} ${pv[1]} C ${g.a!.join(' ')} ${p[0]} ${p[1]}`
							: `M ${pv[0]} ${pv[1]} L ${p[0]} ${p[1]}`
			});
			pv = p;
		});
		editMids = mids;
		editSegs = segs;
		editPts = a.flatMap((g, i) =>
			g.p
				? [
						{
							i,
							x: g.p[0],
							y: g.p[1],
							active: editor.edit!.pis?.includes(i) || editor.edit!.pi === i
						}
					]
				: []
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

	const ALIGN_THRESHOLD = 0.6;
	const xLines = (b: Box) => [b.x, b.x + b.w / 2, b.x + b.w];
	const yLines = (b: Box) => [b.y, b.y + b.h / 2, b.y + b.h];

	/** Bounding boxes of unselected top-level shapes, used for smart guides. */
	function targetBoxes(exclude: Set<string>): Box[] {
		const out: Box[] = [];
		if (!cv) return out;
		for (const s of editor.shapes) {
			if (exclude.has(s.id)) continue;
			if (s.children?.some((c) => exclude.has(c.id))) continue;
			const n = cv.querySelector<SVGGraphicsElement>(`.sh[data-id="${s.id}"]`);
			if (!n) continue;
			const b = boxOf(n);
			if (b) out.push(b);
		}
		return out;
	}

	function alignBox(
		box: Box,
		targets: Box[]
	): { dx: number; dy: number; hitX: boolean; hitY: boolean } {
		let dx = 0;
		let dy = 0;
		let hitX = false;
		let hitY = false;
		let bestX = ALIGN_THRESHOLD + 1;
		let bestY = ALIGN_THRESHOLD + 1;
		const sx = xLines(box);
		const sy = yLines(box);
		for (const t of targets) {
			for (const tx of xLines(t)) {
				for (const v of sx) {
					const d = tx - v;
					const ad = Math.abs(d);
					if (ad <= ALIGN_THRESHOLD && ad < bestX) {
						bestX = ad;
						dx = d;
						hitX = true;
					}
				}
			}
			for (const ty of yLines(t)) {
				for (const v of sy) {
					const d = ty - v;
					const ad = Math.abs(d);
					if (ad <= ALIGN_THRESHOLD && ad < bestY) {
						bestY = ad;
						dy = d;
						hitY = true;
					}
				}
			}
		}
		return { dx, dy, hitX, hitY };
	}

	function collectGuides(
		box: Box,
		targets: Box[]
	): { x1: number; y1: number; x2: number; y2: number }[] {
		const matches = new Map<string, GuideMatch>();
		const add = (axis: 'x' | 'y', pos: number, min: number, max: number) => {
			const key = `${axis}:${r2(pos)}`;
			const m = matches.get(key);
			if (m) {
				m.min = Math.min(m.min, min);
				m.max = Math.max(m.max, max);
			} else matches.set(key, { axis, pos, min, max });
		};
		for (const t of targets) {
			for (const tx of xLines(t)) {
				if (xLines(box).some((v) => Math.abs(v - tx) < 0.02))
					add('x', tx, Math.min(box.y, t.y), Math.max(box.y + box.h, t.y + t.h));
			}
			for (const ty of yLines(t)) {
				if (yLines(box).some((v) => Math.abs(v - ty) < 0.02))
					add('y', ty, Math.min(box.x, t.x), Math.max(box.x + box.w, t.x + t.w));
			}
		}
		return [...matches.values()].map((m) =>
			m.axis === 'x'
				? { x1: m.pos, y1: m.min, x2: m.pos, y2: m.max }
				: { x1: m.min, y1: m.pos, x2: m.max, y2: m.pos }
		);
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

	/** Screen-space bounds of each top-level shape, unioned across multi-part shapes. */
	function shapeBoxes(): Map<string, Box> {
		const out = new Map<string, Box>();
		if (!cv) return out;
		for (const s of editor.shapes) {
			let box: Box | null = null;
			cv.querySelectorAll<SVGGraphicsElement>(`.sh[data-id="${s.id}"]`).forEach((n) => {
				const q = boxOf(n);
				if (!q) return;
				if (!box) box = q;
				else {
					const x1 = Math.min(box.x, q.x);
					const y1 = Math.min(box.y, q.y);
					const x2 = Math.max(box.x + box.w, q.x + q.w);
					const y2 = Math.max(box.y + box.h, q.y + q.h);
					box = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
				}
			});
			if (box) out.set(s.id, box);
		}
		return out;
	}

	const overlaps = (a: Box, b: Box, pad: number) =>
		a.x - pad <= b.x + b.w &&
		a.x + a.w + pad >= b.x &&
		a.y - pad <= b.y + b.h &&
		a.y + a.h + pad >= b.y;

	function onPointerDown(e: PointerEvent) {
		if (e.button) return;
		editor.canvasInteraction = true;
		guides = [];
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
				if (d.sg !== undefined) {
					editor.edit.seg = +d.sg;
					editor.edit.pi = null;
					editor.edit.pis = [];
					editor.msg('Segment selected — press Delete to remove it.');
					return;
				}
				if (d.pi !== undefined) {
					const i = +d.pi;
					editor.edit.seg = null;
					const mod = e.shiftKey || e.metaKey || e.ctrlKey;
					if (mod) {
						const cur = editor.edit.pis ?? [];
						const next = cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i];
						editor.edit.pis = next;
						editor.edit.pi = next.includes(i) ? i : (next[next.length - 1] ?? null);
						return;
					}
					if (!editor.edit.pis?.includes(i)) {
						editor.edit.pis = [i];
						editor.edit.pi = i;
					} else {
						editor.edit.pi = i;
					}
					const segs = parseD(editor.editShape!.d!);
					drag = {
						mode: 'pt',
						before: JSON.stringify(editor.icons),
						segs,
						pts: [...editor.edit.pis],
						grabbed: i,
						origPts: editor.edit.pis.map((pi) => ({
							i: pi,
							x: segs[pi].p![0],
							y: segs[pi].p![1]
						})),
						moved: false
					};
					return;
				}
				if (d.ins !== undefined) {
					const before = JSON.stringify(editor.icons);
					const s = editor.editShape!;
					const a = parseD(s.d!);
					const i = +d.ins;
					const segment = a[i];
					const start = a[i - 1]?.p;
					if (!start) return;
					const halves =
						segment.c === 'Z'
							? [{ c: 'L' as const, p: [+(d.x ?? 0), +(d.y ?? 0)] }, segment]
							: splitSegment(start, segment);
					if (!halves) return;
					a.splice(i, 1, ...halves);
					editor.edit.pi = i;
					editor.edit.pis = [i];
					editor.edit.seg = null;
					s.rad = shiftRad(s.rad, i, 1);
					s.d = formatSplitPath(a);
					drag = {
						mode: 'pt',
						before,
						segs: a,
						pts: [i],
						grabbed: i,
						origPts: [{ i, x: a[i].p![0], y: a[i].p![1] }],
						ra: rawPt(e),
						moved: true
					};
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
					orig: JSON.parse(JSON.stringify(editor.selShapes)),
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
					orig: JSON.parse(JSON.stringify(editor.selShapes)),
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
					orig: JSON.parse(JSON.stringify(editor.selShapes)),
					moved: false
				};
			} else {
				const add = e.shiftKey || e.metaKey || e.ctrlKey;
				const base = add ? [...editor.sel] : [];
				if (!add) editor.sel.clear();
				drag = { mode: 'marquee', a: rawPt(e), base, moved: false };
			}
			return;
		}

		drag = { mode: 'draw', a: p, big: false };
	}

	function onPointerMove(e: PointerEvent) {
		const p = pt(e);
		editor.cursor = p;
		if (editor.pen) return;
		if (!drag) return;

		if (drag.mode === 'marquee') {
			const [ax, ay] = drag.a!;
			const [cx, cy] = rawPt(e);
			const box = {
				x: Math.min(ax, cx),
				y: Math.min(ay, cy),
				w: Math.abs(cx - ax),
				h: Math.abs(cy - ay)
			};
			if (!drag.moved && Math.max(box.w, box.h) < 0.12 * ui) return;
			drag.moved = true;
			marquee = box;
			const boxes = shapeBoxes();
			const ids = new Set(drag.base ?? []);
			for (const s of editor.shapes) {
				const b = boxes.get(s.id);
				if (b && overlaps(b, box, (s.sw ?? 0) / 2)) ids.add(s.id);
			}
			const cur = [...editor.sel];
			if (cur.length !== ids.size || cur.some((id) => !ids.has(id))) editor.setSel(ids);
			return;
		}

		if (drag.mode === 'pt') {
			const d = drag;
			if (d.ra) {
				const raw = rawPt(e);
				if (Math.hypot(raw[0] - d.ra[0], raw[1] - d.ra[1]) < 0.125 * ui) return;
				d.ra = undefined;
			}
			const s = editor.editShape!;
			const orig = d.origPts ?? [];
			const grabbed = orig.find((q) => q.i === d.grabbed) ?? orig[0];
			if (!grabbed) return;
			const targets =
				d.targets ??
				(d.targets = [
					...targetBoxes(new Set([editor.edit!.id])),
					...(d.segs ?? []).flatMap((g, i) =>
						!d.pts?.includes(i) && g.p ? [{ x: g.p[0], y: g.p[1], w: 0, h: 0 }] : []
					)
				]);
			let dx = p[0] - grabbed.x;
			let dy = p[1] - grabbed.y;
			let x1 = Infinity,
				y1 = Infinity,
				x2 = -Infinity,
				y2 = -Infinity;
			orig.forEach((q) => {
				x1 = Math.min(x1, q.x + dx);
				y1 = Math.min(y1, q.y + dy);
				x2 = Math.max(x2, q.x + dx);
				y2 = Math.max(y2, q.y + dy);
			});
			const proposed = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
			const al = alignBox(proposed, targets);
			if (al.hitX) dx += al.dx;
			if (al.hitY) dy += al.dy;
			dx = r2(dx);
			dy = r2(dy);
			orig.forEach((q) => {
				d.segs![q.i].p = [r2(q.x + dx), r2(q.y + dy)];
			});
			s.d = fmtD(d.segs!);
			guides = collectGuides(
				{ x: x1 + (al.hitX ? al.dx : 0), y: y1 + (al.hitY ? al.dy : 0), w: x2 - x1, h: y2 - y1 },
				targets
			);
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
			if (drag.orig) {
				const targets =
					drag.targets ?? (drag.targets = targetBoxes(new Set(drag.orig.map((o) => o.id))));
				const near = (v: number, vals: number[]) => {
					let best: number | null = null;
					let bd = ALIGN_THRESHOLD + 1;
					for (const t of vals) {
						const d = Math.abs(t - v);
						if (d <= ALIGN_THRESHOLD && d < bd) {
							bd = d;
							best = t;
						}
					}
					return best;
				};
				if (h.includes('e') || h.includes('w')) {
					const snap = near(h.includes('e') ? x2 : x1, targets.flatMap(xLines));
					if (snap !== null) {
						if (h.includes('e') && snap >= x1 + m) x2 = snap;
						else if (h.includes('w') && snap <= x2 - m) x1 = snap;
					}
				}
				if (h.includes('s') || h.includes('n')) {
					const snap = near(h.includes('s') ? y2 : y1, targets.flatMap(yLines));
					if (snap !== null) {
						if (h.includes('s') && snap >= y1 + m) y2 = snap;
						else if (h.includes('n') && snap <= y2 - m) y1 = snap;
					}
				}
				const nb = {
					x: Math.min(x1, x2),
					y: Math.min(y1, y2),
					w: Math.abs(x2 - x1),
					h: Math.abs(y2 - y1)
				};
				guides = collectGuides(nb, targets);
				sx = B.w > 0.001 ? (x2 - x1) / B.w : 1;
				sy = B.h > 0.001 ? (y2 - y1) / B.h : 1;
			}
			drag.moved = true;
			// Scale origin is the edge/corner opposite the dragged handle, so that edge stays fixed.
			const ox = h.includes('w') ? B.x + B.w : B.x; // 'w' drag → fixed right edge
			const oy = h.includes('n') ? B.y + B.h : B.y; // 'n' drag → fixed bottom edge
			const nx = h.includes('w') ? x2 : x1; // new position of fixed edge
			const ny = h.includes('n') ? y2 : y1;
			drag.orig!.forEach((o) => {
				editor.replaceShape(scaled(o, ox, oy, sx, sy, nx, ny));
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
			drag.orig!.forEach((o) => {
				editor.replaceShape(rotated(o, delta, pivot));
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
			if (drag.b0 === undefined) drag.b0 = bboxOf(drag.orig!.map((o) => o.id));
			const b = drag.b0;
			const gridAdj = (v: number, w: number) =>
				[v, v + w]
					.map((x) => Math.round(x / q) * q - x)
					.sort((m, n) => Math.abs(m) - Math.abs(n))[0];
			if (b) {
				const targets =
					drag.targets ?? (drag.targets = targetBoxes(new Set(drag.orig!.map((o) => o.id))));
				const proposed = { ...b, x: b.x + dx, y: b.y + dy };
				const al = alignBox(proposed, targets);
				if (al.hitX) dx += al.dx;
				else if (q) dx += gridAdj(b.x + dx, b.w);
				if (al.hitY) dy += al.dy;
				else if (q) dy += gridAdj(b.y + dy, b.h);
				dx = r2(dx);
				dy = r2(dy);
				guides = collectGuides({ ...b, x: b.x + dx, y: b.y + dy }, targets);
			} else {
				if (q) {
					dx = Math.round(dx / q) * q;
					dy = Math.round(dy / q) * q;
				}
				dx = r2(dx);
				dy = r2(dy);
				guides = [];
			}
			drag.orig!.forEach((o) => {
				editor.replaceShape(moved(o, dx, dy));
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
		editor.canvasInteraction = false;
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
			editor.setTool('select');
			editor.persist();
		}
		editor.draft = null;
		guides = [];
		marquee = null;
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
	viewBox={`0 0 ${editor.grid} ${editor.grid}`}
	aria-label="Icon canvas"
	role="application"
	class="box-content block aspect-square w-[min(100%,576px)] touch-none rounded border border-line bg-cv text-ink select-none {editor.edit
		? 'overflow-visible'
		: ''} {editor.tool !== 'select' ? 'cursor-crosshair' : ''}"
	onpointerdown={onPointerDown}
	onpointermove={onPointerMove}
	onpointerup={endDrag}
	onpointercancel={endDrag}
>
	<defs>
		<pattern id="g" width="1" height="1" patternUnits="userSpaceOnUse">
			<path d="M1 0H0V1" fill="none" stroke="var(--grid)" stroke-width={editor.grid / CANVAS_PX} />
		</pattern>
	</defs>
	<rect width={editor.grid} height={editor.grid} fill="url(#g)" />
	<rect
		x={keyInset}
		y={keyInset}
		width={editor.grid - 2 * keyInset}
		height={editor.grid - 2 * keyInset}
		fill="none"
		stroke="var(--key)"
		stroke-width={0.06 * ui}
		stroke-dasharray={`${0.3 * ui} ${0.3 * ui}`}
	/>
	<path
		d={`M${editor.grid / 2} 0V${editor.grid}M0 ${editor.grid / 2}H${editor.grid}`}
		stroke="var(--key)"
		stroke-width={0.04 * ui}
	/>
	{#if editor.keys}
		<Keylines size={editor.grid} />
	{/if}

	{#each editor.shapes as s (s.id)}
		<ShapeEl {s} mode="ed" />
	{/each}
	{#each editor.shapes as s (s.id)}
		{#if (s.type === 'subtract' || s.type === 'group') && s.children && (editor.expanded.has(s.id) || s.children.some( (c) => editor.sel.has(c.id) ))}
			{#each s.children as c (c.id)}
				<g class="sh" data-id={c.id} opacity="0" pointer-events="none">
					<ShapeEl s={c} mode="plain" />
				</g>
			{/each}
		{/if}
	{/each}
	{#each editor.shapes as s (s.id)}
		<ShapeEl {s} mode="hit" />
		{#if (s.type === 'subtract' || s.type === 'group') && s.children && s.children.some( (c) => editor.sel.has(c.id) )}
			{#each s.children as c (c.id)}
				<ShapeEl s={c} mode="hit" />
			{/each}
		{/if}
	{/each}

	{#if editor.draft}
		<ShapeEl s={editor.draft} />
	{/if}

	{#if marquee}
		<rect
			x={marquee.x}
			y={marquee.y}
			width={marquee.w}
			height={marquee.h}
			fill="var(--acc)"
			fill-opacity="0.14"
			stroke="var(--acc)"
			stroke-width={0.06 * ui}
			pointer-events="none"
		/>
	{/if}

	{#if !editor.shapes.length && !editor.draft && !editor.pen}
		<g transform={`scale(${ui})`}>
			<text x="12" y="12.4" text-anchor="middle" font-size=".9" fill="var(--mut)">
				Pick a tool and draw here
			</text>
		</g>
	{/if}

	{#if editor.pen}
		<polyline points={penPoints} fill="none" stroke="var(--acc)" stroke-width={0.15 * ui} />
		{#each editor.pen.pts as q, i (i)}
			<circle cx={q[0]} cy={q[1]} r={0.25 * ui} fill="var(--acc)" />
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
			stroke-width={0.08 * ui}
			stroke-dasharray={`${0.25 * ui} ${0.15 * ui}`}
			pointer-events="none"
		/>
	{/each}

	{#each handles as h, i (i)}
		<rect
			class="hd"
			data-h={h.h}
			x={h.x - 0.25 * ui}
			y={h.y - 0.25 * ui}
			width={0.5 * ui}
			height={0.5 * ui}
			fill="var(--cv)"
			stroke="var(--acc)"
			stroke-width={0.1 * ui}
			style="cursor:{CURSORS[h.h]}-resize"
		/>
	{/each}

	{#each guides as g, i (i)}
		<line
			x1={g.x1}
			y1={g.y1}
			x2={g.x2}
			y2={g.y2}
			stroke="var(--acc)"
			stroke-width={0.06 * ui}
			stroke-dasharray={`${0.25 * ui} ${0.15 * ui}`}
			pointer-events="none"
		/>
	{/each}

	{#if rotAt}
		<line
			x1={rotAt.x}
			y1={rotAt.edgeY}
			x2={rotAt.x}
			y2={rotAt.y}
			stroke="var(--acc)"
			stroke-width={0.06 * ui}
			pointer-events="none"
		/>
		<circle
			class="hd"
			data-h="rot"
			cx={rotAt.x}
			cy={rotAt.y}
			r={0.38 * ui}
			fill="var(--cv)"
			stroke="var(--acc)"
			stroke-width={0.1 * ui}
			style="cursor:grab"
		>
			<title>Drag to rotate — hold Shift to snap to 15°</title>
		</circle>
	{/if}

	{#if editor.edit}
		{#each editSegs as sg (sg.i)}
			<path
				d={sg.d}
				fill="none"
				stroke="rgba(0,0,0,0)"
				stroke-width={1.1 * ui}
				stroke-linecap="round"
				pointer-events="stroke"
				data-sg={sg.i}
				style="cursor:pointer"
			/>
			{#if editor.edit.seg === sg.i}
				<path
					d={sg.d}
					fill="none"
					stroke="var(--acc)"
					stroke-width={0.16 * ui}
					stroke-linecap="round"
					pointer-events="none"
				/>
			{/if}
		{/each}
	{/if}

	{#each editMids as m, i (i)}
		<circle
			data-ins={m.i}
			data-x={m.x}
			data-y={m.y}
			cx={m.x}
			cy={m.y}
			r={0.2 * ui}
			fill="var(--cv)"
			stroke="var(--acc)"
			stroke-width={0.06 * ui}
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
			r={0.35 * ui}
			fill={p.active ? 'var(--acc)' : 'var(--cv)'}
			stroke="var(--acc)"
			stroke-width={0.1 * ui}
			style="cursor:move"
		/>
	{/each}
</svg>
