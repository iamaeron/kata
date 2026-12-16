import { SvelteSet } from 'svelte/reactivity';
import {
	boundsOf,
	centerOf,
	cloneShape,
	cloneShapes,
	fmtD,
	mk,
	moved,
	normDeg,
	parseD,
	radTargets,
	r2,
	rotated,
	scaled,
	rotBounds,
	rotOf,
	shiftRad,
	slug,
	sprite,
	ST,
	subtractShapes,
	svelteOf,
	svgOf,
	toD,
	tsxOf,
	uid
} from './geometry';
import { deleteSegment } from './boolean';
import { seed } from './seed';
import type { Box, Icon, Shape, Style, Tool, Variant, VariantKind } from './types';

type Saver = { save: (o: { filename: string; data: string | Blob }) => Promise<unknown> };

export class Editor {
	icons = $state<Icon[]>([]);
	iconId = $state('');
	variantId = $state('');
	sel = new SvelteSet<string>();
	expanded = new SvelteSet<string>();
	tool = $state<Tool>('select');
	step = $state(1);
	keys = $state(true);
	style = $state<Style>(ST());
	pen = $state<{ pts: number[][] } | null>(null);
	draft = $state<Shape | null>(null);
	cursor = $state<number[] | null>(null);
	edit = $state<{ id: string; pi: number | null; pis: number[]; seg?: number | null } | null>(null);
	box = $state<Box | null>(null);
	message = $state('');
	size = $state(24);
	pngColor = $state('#161824');

	undoStack: string[] = [];
	redoStack: string[] = [];
	dl: Saver | null = null;
	clipboard: Shape[] = [];
	pasteCount = 0;

	constructor() {
		let loaded: Icon[] | null = null;
		try {
			const j = typeof localStorage !== 'undefined' ? localStorage.getItem('glyphbench') : null;
			loaded = j ? JSON.parse(j) : null;
		} catch {
			loaded = null;
		}
		if (!Array.isArray(loaded) || !loaded.length || !loaded[0].variants) loaded = seed();
		this.icons = loaded;
		this.iconId = loaded[0].id;
		this.variantId = loaded[0].variants[0].id;
	}

	get icon(): Icon {
		return this.icons.find((i) => i.id === this.iconId) ?? this.icons[0];
	}

	get variant(): Variant {
		const ic = this.icon;
		return ic.variants.find((v) => v.id === this.variantId) ?? ic.variants[0];
	}

	get shapes(): Shape[] {
		return this.variant.shapes;
	}

	get selShapes(): Shape[] {
		const out: Shape[] = [];
		const walk = (list: Shape[]) => {
			for (const s of list) {
				if (this.sel.has(s.id)) {
					out.push(s);
					continue;
				}
				if (s.children) walk(s.children);
			}
		};
		walk(this.shapes);
		return out;
	}

	findShape(id: string, list: Shape[] = this.shapes): Shape | undefined {
		for (const s of list) {
			if (s.id === id) return s;
			if (s.children) {
				const hit = this.findShape(id, s.children);
				if (hit) return hit;
			}
		}
		return undefined;
	}

	replaceShape(next: Shape, list: Shape[] = this.shapes): boolean {
		const i = list.findIndex((s) => s.id === next.id);
		if (i >= 0) {
			list[i] = next;
			return true;
		}
		for (const s of list) {
			if (s.children && this.replaceShape(next, s.children)) return true;
		}
		return false;
	}

	/** Map every selected shape (including children of subtract layers). */
	mapSelected(fn: (s: Shape) => Shape, list: Shape[] = this.shapes): Shape[] {
		return list.map((s) => {
			if (this.sel.has(s.id)) return fn(s);
			if (s.children) return { ...s, children: this.mapSelected(fn, s.children) };
			return s;
		});
	}

	removeSelected(list: Shape[] = this.shapes): Shape[] {
		const out: Shape[] = [];
		for (const s of list) {
			if (this.sel.has(s.id)) continue;
			if (s.children) {
				const kids = this.removeSelected(s.children);
				if (s.type === 'subtract' && kids.length < 2) {
					if (kids.length === 1) out.push(kids[0]);
					continue;
				}
				out.push({ ...s, children: kids });
			} else out.push(s);
		}
		return out;
	}

	toggleExpand(id: string) {
		if (this.expanded.has(id)) this.expanded.delete(id);
		else this.expanded.add(id);
	}

	get editShape(): Shape | undefined {
		return this.edit ? this.findShape(this.edit!.id) : undefined;
	}

	get code(): string {
		return svgOf(this.variant, this.size);
	}

	get tsx(): string {
		return tsxOf(this.variant, this.size);
	}

	get svelte(): string {
		return svelteOf(this.variant, this.size);
	}

	msg(t: string) {
		this.message = t;
	}

	/* ---------- persistence / history ---------- */
	persist() {
		try {
			localStorage.setItem('glyphbench', JSON.stringify(this.icons));
		} catch {
			/* ignore */
		}
	}

	mutate(fn: () => void) {
		this.undoStack.push(JSON.stringify(this.icons));
		if (this.undoStack.length > 80) this.undoStack.shift();
		this.redoStack = [];
		fn();
		this.validateEdit();
		this.persist();
	}

	restore(from: string[], to: string[]) {
		if (!from.length) return;
		to.push(JSON.stringify(this.icons));
		this.icons = JSON.parse(from.pop()!);
		if (!this.icons.find((i) => i.id === this.iconId)) this.iconId = this.icons[0].id;
		this.variantId = this.variant.id;
		const keep = [...this.sel].filter((id) => !!this.findShape(id));
		this.setSel(keep);
		this.validateEdit();
		this.persist();
	}

	undo() {
		this.restore(this.undoStack, this.redoStack);
	}

	redo() {
		this.restore(this.redoStack, this.undoStack);
	}

	validateEdit() {
		if (this.edit) {
			const es = this.editShape;
			if (!es || es.type !== 'path') this.edit = null;
		}
	}

	setSel(ids: Iterable<string>) {
		this.sel.clear();
		for (const id of ids) this.sel.add(id);
	}

	setTool(t: Tool) {
		this.tool = t;
		this.pen = null;
		this.edit = null;
	}

	/* ---------- selection ---------- */
	selectIcon(id: string) {
		this.iconId = id;
		this.variantId = this.icon.variants[0].id;
		this.sel.clear();
		this.expanded.clear();
	}

	selectVariant(id: string) {
		this.variantId = id;
		this.sel.clear();
		this.expanded.clear();
	}

	selectLayer(id: string, shift: boolean) {
		if (shift) {
			if (this.sel.has(id)) this.sel.delete(id);
			else this.sel.add(id);
		} else this.setSel([id]);
	}

	/* ---------- icons / variants ---------- */
	newIcon() {
		this.mutate(() => {
			const i: Icon = {
				id: uid(),
				name: 'icon-' + (this.icons.length + 1),
				variants: [{ id: uid(), name: 'Regular', shapes: [] }]
			};
			this.icons.push(i);
			this.iconId = i.id;
			this.variantId = i.variants[0].id;
			this.sel.clear();
		});
	}

	dupIcon(id = this.iconId) {
		const from = this.icons.findIndex((i) => i.id === id);
		if (from < 0) return;
		this.mutate(() => {
			const src = this.icons[from];
			const i: Icon = {
				id: uid(),
				name: src.name + '-copy',
				variants: src.variants.map((v) => ({
					id: uid(),
					name: v.name,
					shapes: cloneShapes(v.shapes)
				}))
			};
			this.icons.splice(from + 1, 0, i);
			this.iconId = i.id;
			this.variantId = i.variants[0].id;
			this.sel.clear();
			this.expanded.clear();
		});
	}

	delIcon(id = this.iconId) {
		if (this.icons.length < 2) {
			this.msg('Keep at least one icon.');
			return;
		}
		const idx = this.icons.findIndex((i) => i.id === id);
		if (idx < 0) return;
		this.mutate(() => {
			const active = this.iconId === id;
			this.icons.splice(idx, 1);
			if (active) {
				const next = this.icons[Math.min(idx, this.icons.length - 1)];
				this.iconId = next.id;
				this.variantId = next.variants[0].id;
				this.sel.clear();
				this.expanded.clear();
			}
		});
	}

	renameIcon(name: string) {
		this.mutate(() => (this.icon.name = name.trim() || 'icon'));
	}

	moveIcon(dragId: string, targetId: string, after: boolean) {
		const from = this.icons.findIndex((i) => i.id === dragId);
		if (from < 0 || dragId === targetId) return;
		const to = this.icons.findIndex((i) => i.id === targetId);
		if (to < 0) return;
		// Insertion index before removal: dragging down shifts the target left by one.
		const insert = after ? to + (from < to ? 0 : 1) : to - (from < to ? 1 : 0);
		if (insert === from) return;
		this.mutate(() => {
			const [item] = this.icons.splice(from, 1);
			this.icons.splice(insert, 0, item);
		});
	}

	/** Reorder a layer in the visual (top-to-bottom) list. */
	moveShape(dragId: string, targetId: string, below: boolean) {
		const n = this.shapes.length;
		const from = this.shapes.findIndex((s) => s.id === dragId);
		const to = this.shapes.findIndex((s) => s.id === targetId);
		if (from < 0 || to < 0 || dragId === targetId) return;
		const vf = n - 1 - from;
		const vt = n - 1 - to;
		let vi = below ? vt + 1 : vt;
		if (vf < vi) vi--;
		vi = Math.max(0, Math.min(n - 1, vi));
		const arrIdx = n - 1 - vi;
		if (arrIdx === from) return;
		this.mutate(() => {
			const [s] = this.shapes.splice(from, 1);
			this.shapes.splice(arrIdx, 0, s);
		});
	}

	renameVariant(name: string) {
		this.mutate(() => (this.variant.name = name.trim() || 'Variant'));
	}

	addVariant(kind: VariantKind) {
		const duotone = (s: Shape): Shape => {
			const o: Shape = { ...s };
			if (s.children) o.children = s.children.map(duotone);
			if (o.type === 'subtract') {
				const base = o.children?.[0];
				if (base) {
					o.fill = base.fill;
					o.stroke = base.stroke;
					o.fillOpacity = base.fillOpacity;
					o.strokeOpacity = base.strokeOpacity;
				}
				return o;
			}
			const closed =
				o.type === 'rect' || o.type === 'ellipse' || (o.type === 'path' && /Z/.test(o.d ?? ''));
			if (closed && o.stroke !== 'none' && o.sw > 0) {
				if (o.fill === 'none') o.fill = o.stroke;
				o.fillOpacity = 0.3;
			}
			return o;
		};
		this.mutate(() => {
			const v = this.variant;
			const n = cloneShapes(v.shapes);
			n.forEach((s) => {
				if (kind === 'bold') s.sw = Math.min(4, r2(s.sw * 1.5));
				if (kind === 'light') s.sw = Math.max(0.5, r2(s.sw * 0.6));
				if (
					kind === 'filled' &&
					s.fill === 'none' &&
					(s.type === 'rect' || s.type === 'ellipse' || (s.type === 'path' && /Z/.test(s.d!)))
				)
					s.fill = s.stroke;
			});
			const nv: Variant = {
				id: uid(),
				name: kind === 'copy' ? v.name + ' copy' : kind[0].toUpperCase() + kind.slice(1),
				shapes: kind === 'duotone' ? n.map(duotone) : n
			};
			this.icon.variants.push(nv);
			this.variantId = nv.id;
			this.sel.clear();
		});
	}

	removeVariant() {
		if (this.icon.variants.length < 2) {
			this.msg('An icon needs at least one variant.');
			return;
		}
		this.mutate(() => {
			const a = this.icon.variants;
			a.splice(a.indexOf(this.variant), 1);
			this.variantId = a[0].id;
			this.sel.clear();
		});
	}

	/* ---------- shapes ---------- */
	delShapes() {
		if (!this.sel.size) return;
		this.mutate(() => {
			this.variant.shapes = this.removeSelected(this.shapes);
			this.sel.clear();
		});
	}

	dupShapes() {
		if (!this.sel.size) return;
		this.mutate(() => {
			const c = this.selShapes.map((s) => cloneShape(moved(s, 1, 1)));
			this.variant.shapes.push(...c);
			this.setSel(c.map((s) => s.id));
		});
	}

	copyShapes() {
		if (!this.sel.size) return;
		this.clipboard = JSON.parse(JSON.stringify(this.selShapes));
		this.pasteCount = 0;
		this.msg(
			this.clipboard.length === 1 ? 'Copied 1 shape.' : `Copied ${this.clipboard.length} shapes.`
		);
	}

	pasteShapes() {
		if (!this.clipboard.length) return;
		this.pasteCount++;
		const d = this.pasteCount;
		const c = this.clipboard.map((s) => cloneShape(moved(s, d, d)));
		this.mutate(() => {
			this.variant.shapes.push(...c);
			this.setSel(c.map((s) => s.id));
		});
		this.msg(c.length === 1 ? 'Pasted 1 shape.' : `Pasted ${c.length} shapes.`);
	}

	order(up: boolean) {
		if (!this.sel.size) return;
		this.mutate(() => {
			const a = this.shapes;
			if (up) {
				for (let i = a.length - 2; i >= 0; i--)
					if (this.sel.has(a[i].id) && !this.sel.has(a[i + 1].id))
						[a[i], a[i + 1]] = [a[i + 1], a[i]];
			} else
				for (let i = 1; i < a.length; i++)
					if (this.sel.has(a[i].id) && !this.sel.has(a[i - 1].id))
						[a[i], a[i - 1]] = [a[i - 1], a[i]];
		});
	}

	flatten() {
		const all = this.shapes;
		let t = all.filter((s) => this.sel.has(s.id));
		if (t.length < 2) t = all.slice();
		if (t.length < 2) {
			this.msg('Flatten needs at least two shapes.');
			return;
		}
		this.mutate(() => {
			const ids = new Set(t.map((s) => s.id));
			const top = Math.max(...t.map((s) => all.indexOf(s)));
			const p: Shape = {
				...t[0],
				id: uid(),
				type: 'path',
				d: t.map(toD).join(' '),
				fr: 'evenodd',
				rad: {},
				rot: 0
			};
			const out: Shape[] = [];
			all.forEach((s, i) => {
				if (!ids.has(s.id)) out.push(s);
				if (i === top) out.push(p);
			});
			this.variant.shapes = out;
			this.setSel([p.id]);
		});
		this.msg(`Flattened ${t.length} shapes into one path.`);
	}

	subtract() {
		// Stack order decides the roles: shapes are painted bottom-to-top, so the
		// lowest array index among the selection is the back/bottom layer.
		// That bottom layer is the minuend (the shape that stays); every upper
		// selected layer is a subtrahend cut out of it.
		const picked = this.shapes.filter((s) => this.sel.has(s.id));
		if (picked.length < 2) {
			this.msg('Select at least two top-level shapes to subtract.');
			return;
		}
		// The bottom-most selected shape is the base/minuend; the rest are cut from it.
		const base = picked[0];
		const subs = picked.slice(1);
		if (!subtractShapes(base, subs)) {
			this.msg('Subtract left nothing.');
			return;
		}
		this.mutate(() => {
			const all = this.shapes;
			const ids = new Set(picked.map((s) => s.id));
			const baseIdx = all.indexOf(base);
			const g: Shape = {
				id: uid(),
				type: 'subtract',
				fill: base.fill,
				stroke: base.stroke,
				sw: base.sw,
				cap: base.cap,
				fr: 'evenodd',
				rot: 0,
				children: picked
			};
			const out: Shape[] = [];
			all.forEach((s, i) => {
				if (!ids.has(s.id)) out.push(s);
				if (i === baseIdx) out.push(g);
			});
			this.variant.shapes = out;
			this.setSel([g.id]);
			this.expanded.add(g.id);
		});
		this.msg(
			`Subtracted ${subs.length} ${subs.length === 1 ? 'shape' : 'shapes'} — expand the layer to edit them.`
		);
	}

	snapShapes() {
		const q = this.step || 0.5;
		const f = (v: number) => r2(Math.round(v / q) * q);
		const t = this.selShapes.length ? this.selShapes : this.shapes;
		if (!t.length) return;
		const snap = (s: Shape) => {
			if (s.type === 'subtract') {
				s.children?.forEach(snap);
				return;
			}
			if (s.type === 'path') {
				const a = parseD(s.d!);
				a.forEach((g) => {
					if (g.p) g.p = [f(g.p[0]), f(g.p[1])];
				});
				s.d = fmtD(a);
			} else if (s.type === 'line') {
				s.x1 = f(s.x1!);
				s.y1 = f(s.y1!);
				s.x2 = f(s.x2!);
				s.y2 = f(s.y2!);
			} else {
				const x2 = f(s.x! + s.w!),
					y2 = f(s.y! + s.h!);
				s.x = f(s.x!);
				s.y = f(s.y!);
				s.w = Math.max(q, x2 - s.x!);
				s.h = Math.max(q, y2 - s.y!);
			}
		};
		this.mutate(() => t.forEach(snap));
		this.msg('Snapped to the grid.');
	}

	/* ---------- properties ---------- */
	setProp(k: string, v: unknown) {
		if (!this.sel.size) {
			(this.style as unknown as Record<string, unknown>)[k] = v;
			return;
		}
		this.mutate(() =>
			this.selShapes.forEach((s) => {
				if (s.type === 'path' && (k === 'x' || k === 'y' || k === 'w' || k === 'h')) {
					const b = boundsOf(s);
					const val = Number(v) || 0;
					if (k === 'x') {
						const q = moved(s, val - b.x, 0);
						s.d = q.d;
					} else if (k === 'y') {
						const q = moved(s, 0, val - b.y);
						s.d = q.d;
					} else if (k === 'w' && b.w > 1e-6) {
						const q = scaled(s, b.x, b.y, val / b.w, 1, b.x, b.y);
						s.d = q.d;
					} else if (k === 'h' && b.h > 1e-6) {
						const q = scaled(s, b.x, b.y, 1, val / b.h, b.x, b.y);
						s.d = q.d;
					}
					return;
				}
				if (s.type === 'subtract' && ['x', 'y', 'w', 'h', 'x1', 'y1', 'x2', 'y2', 'rx'].includes(k))
					return;
				(s as unknown as Record<string, unknown>)[k] = v;
			})
		);
	}

	radVals(): number[] {
		const pi = this.edit && this.edit.pi != null ? this.edit.pi : null;
		const vals: number[] = [];
		(this.edit ? [this.editShape] : this.selShapes).forEach((s) => {
			if (!s) return;
			const t = radTargets(s, pi);
			if (!t) return;
			if (s.type === 'rect') vals.push(s.rx || 0);
			else t.forEach((i) => vals.push(+(s.rad?.[i] ?? 0)));
		});
		return vals;
	}

	applyRadius(v: number) {
		const pi = this.edit && this.edit.pi != null ? this.edit.pi : null;
		const jobs = (this.edit ? [this.editShape] : this.selShapes)
			.filter((s): s is Shape => !!s)
			.map((s) => ({ s, idx: radTargets(s, pi) }))
			.filter((j) => j.idx);
		if (!jobs.length) {
			this.msg('No corners can be rounded on this selection.');
			return;
		}
		this.mutate(() =>
			jobs.forEach(({ s, idx }) => {
				if (s.type === 'rect') s.rx = Math.min(v, s.w! / 2, s.h! / 2);
				else {
					const r = { ...(s.rad || {}) };
					idx!.forEach((i) => (r[i] = v));
					s.rad = r;
				}
			})
		);
	}

	/* ---------- rotation ---------- */
	rotVals(): number[] {
		return this.selShapes.map((s) => rotOf(s));
	}

	/** Pivot for group rotation: the shape's center, or the selection's bounds center. */
	selPivot(): number[] | null {
		const t = this.selShapes;
		if (!t.length) return null;
		if (t.length === 1) return centerOf(t[0]);
		let x1 = 1e9,
			y1 = 1e9,
			x2 = -1e9,
			y2 = -1e9;
		t.forEach((s) => {
			const b = rotBounds(s);
			x1 = Math.min(x1, b.x);
			y1 = Math.min(y1, b.y);
			x2 = Math.max(x2, b.x + b.w);
			y2 = Math.max(y2, b.y + b.h);
		});
		return [r2((x1 + x2) / 2), r2((y1 + y2) / 2)];
	}

	rotateSelection(deg: number) {
		if (!this.sel.size || !deg) return;
		const p = this.selPivot() ?? undefined;
		this.mutate(() => {
			this.variant.shapes = this.mapSelected((s) => rotated(s, deg, p));
		});
	}

	nudgeSelection(dx: number, dy: number) {
		if (!this.sel.size) return;
		this.mutate(() => {
			this.variant.shapes = this.mapSelected((s) => moved(s, dx, dy));
		});
	}

	deleteShapeById(id: string, list: Shape[] = this.shapes): Shape[] {
		const out: Shape[] = [];
		for (const s of list) {
			if (s.id === id) continue;
			if (s.children) {
				const kids = this.deleteShapeById(id, s.children);
				if (kids.length !== s.children.length) {
					if (s.type === 'subtract' && kids.length < 2) {
						if (kids.length === 1) out.push(kids[0]);
						continue;
					}
					out.push({ ...s, children: kids });
					continue;
				}
			}
			out.push(s);
		}
		return out;
	}

	/** Set an absolute angle on each selected shape, spinning about its own center. */
	setRot(deg: number) {
		if (!this.sel.size) return;
		this.mutate(() => {
			this.variant.shapes = this.mapSelected((s) => rotated(s, normDeg(deg) - rotOf(s)));
		});
	}

	/** Flip the selection horizontally and/or vertically around its combined center,
	 * mirroring each shape's geometry too (like Figma's flip). */
	flip(h: boolean, v: boolean) {
		if (!this.sel.size) return;
		const t = this.selShapes;
		if (!t.length) return;
		let x1 = 1e9,
			y1 = 1e9,
			x2 = -1e9,
			y2 = -1e9;
		t.forEach((s) => {
			const b = rotBounds(s);
			x1 = Math.min(x1, b.x);
			y1 = Math.min(y1, b.y);
			x2 = Math.max(x2, b.x + b.w);
			y2 = Math.max(y2, b.y + b.h);
		});
		const cx = r2((x1 + x2) / 2);
		const cy = r2((y1 + y2) / 2);
		this.mutate(() => {
			this.variant.shapes = this.mapSelected((s) => {
				const c = centerOf(s);
				let o: Shape = { ...s };
				if (h || v) {
					o = scaled(o, c[0], c[1], h ? -1 : 1, v ? -1 : 1, c[0], c[1]);
					// mirroring reverses the sense of rotation
					const nr = (h ? -1 : 1) * (v ? -1 : 1) * rotOf(o);
					if (nr) o = { ...o, rot: nr };
				}
				const dx = h ? r2(2 * (cx - c[0])) : 0;
				const dy = v ? r2(2 * (cy - c[1])) : 0;
				if (dx || dy) o = moved(o, dx, dy);
				return o;
			});
		});
	}

	/* ---------- points editing ---------- */
	editPts(id: string) {
		const s = this.findShape(id);
		if (!s) return;
		if (s.type === 'subtract') {
			this.msg('Expand the subtract layer and pick a child shape to edit its points.');
			return;
		}
		this.mutate(() => {
			if (s.type === 'rect') {
				const q = Math.min(s.rx || 0, s.w! / 2, s.h! / 2);
				s.d = toD({ ...s, rx: 0 });
				s.type = 'path';
				s.rad = q > 0 ? { 0: q, 1: q, 2: q, 3: q } : {};
			} else if (s.type !== 'path') {
				s.d = toD(s);
				s.type = 'path';
			} else if (rotOf(s)) {
				s.d = toD(s);
			}
			// Rotation is baked into the path data so edit points stay in canvas space.
			s.rot = 0;
			this.setSel([id]);
			this.edit = { id, pi: null, pis: [], seg: null };
		});
		this.msg(
			'Editing points: drag to move, Shift-click to multi-select, click a small circle to add one, click a segment and press Delete to remove it, Esc finishes.'
		);
	}

	delPt() {
		const s = this.editShape;
		if (!s) return;
		const selected = new Set(
			this.edit!.pis?.length ? this.edit!.pis : this.edit!.pi != null ? [this.edit!.pi] : []
		);
		if (!selected.size) return;
		const a = parseD(s.d!);
		const pointCount = a.filter((x) => x.p).length;
		if (pointCount - selected.size < 2) {
			this.msg('A path needs at least two points.');
			return;
		}
		this.mutate(() => {
			for (const i of [...selected].sort((m, n) => n - m)) {
				if (!a[i] || !a[i].p) continue;
				const [r] = a.splice(i, 1);
				if (r.c === 'M' && a[i] && (a[i].c === 'L' || a[i].c === 'A')) a[i] = { ...a[i], c: 'M' };
				s.rad = shiftRad(s.rad, i, -1);
			}
			s.d = fmtD(a);
			this.edit!.pi = null;
			this.edit!.pis = [];
		});
	}

	delSeg() {
		const s = this.editShape;
		const idx = this.edit?.seg;
		if (!s || s.type !== 'path' || idx == null || !s.d) return;
		const a = parseD(s.d);
		const seg = a[idx];
		if (!seg || seg.c === 'M') return;
		const res = deleteSegment(a, idx);
		if (!res) {
			this.mutate(() => {
				this.variant.shapes = this.deleteShapeById(s.id);
				this.setSel([]);
				this.edit = null;
			});
			this.msg('Removed the path.');
			return;
		}
		this.mutate(() => {
			if (s.rad) {
				const nr: Record<number, number> = {};
				for (const [k, v] of Object.entries(s.rad)) {
					const nk = res.map.get(+k);
					if (nk != null) nr[nk] = v;
				}
				s.rad = nr;
			}
			s.d = fmtD(res.segs);
			if (this.edit) {
				this.edit.seg = null;
				this.edit.pi = null;
				this.edit.pis = [];
			}
		});
	}

	toggleClose() {
		const s = this.editShape;
		if (!s) return;
		const a = parseD(s.d!);
		this.mutate(() => {
			if (a[a.length - 1].c === 'Z') a.pop();
			else a.push({ c: 'Z' });
			s.d = fmtD(a);
		});
	}

	penEnd(closed: boolean) {
		const P = this.pen ? this.pen.pts : [];
		this.pen = null;
		if (P.length < 2) return;
		this.mutate(() => {
			const s = mk(
				'path',
				{ d: 'M ' + P.map((q) => q.join(' ')).join(' L ') + (closed ? ' Z' : '') },
				this.style
			);
			this.shapes.push(s);
			this.setSel([s.id]);
			this.tool = 'select';
		});
	}

	/* ---------- export ---------- */
	initSave() {
		(async () => {
			try {
				const c = (window as unknown as { claude?: { use: (n: string) => Promise<Saver> } }).claude;
				if (c) this.dl = await c.use('downloads');
			} catch {
				this.dl = null;
			}
		})();
	}

	fname(ext: string) {
		return `${slug(this.icon.name)}-${slug(this.variant.name)}${ext}`;
	}

	async saveFile(name: string, data: string | Blob) {
		if (this.dl) {
			try {
				await this.dl.save({ filename: name, data });
				this.msg('Saved ' + name);
			} catch (e) {
				const err = e as { code?: string; message?: string };
				this.msg(
					err && err.code === 'declined'
						? 'Save cancelled.'
						: 'Couldn’t save: ' + ((err && err.message) || 'unknown error')
				);
			}
			return;
		}
		try {
			const blob = data instanceof Blob ? data : new Blob([data], { type: 'image/svg+xml' });
			const url = URL.createObjectURL(blob);
			const a = document.createElement('a');
			a.href = url;
			a.download = name;
			a.style.display = 'none';
			document.body.appendChild(a);
			a.click();
			a.remove();
			setTimeout(() => URL.revokeObjectURL(url), 10_000);
			this.msg('Saved ' + name);
		} catch {
			this.msg('Saving isn’t available here. Use Copy SVG instead.');
		}
	}

	exportSVG() {
		return this.saveFile(this.fname('.svg'), svgOf(this.variant, this.size));
	}

	exportSprite(all: boolean) {
		return all
			? this.saveFile('icons-sprite.svg', sprite(this.icons))
			: this.saveFile(slug(this.icon.name) + '-sprite.svg', sprite([this.icon]));
	}

	async exportPNG() {
		const n = this.size;
		const svg = svgOf(this.variant, n).replace(/currentColor/g, this.pngColor);
		try {
			const img = new Image();
			img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
			await img.decode();
			const c = document.createElement('canvas');
			c.width = c.height = n;
			c.getContext('2d')!.drawImage(img, 0, 0, n, n);
			const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
			if (blob) await this.saveFile(this.fname(`-${n}.png`), blob);
		} catch {
			this.msg('Couldn’t render the PNG.');
		}
	}

	async copySVG() {
		try {
			await navigator.clipboard.writeText(this.code);
		} catch {
			const t = document.createElement('textarea');
			t.value = this.code;
			document.body.appendChild(t);
			t.select();
			document.execCommand('copy');
			t.remove();
		}
		this.msg('Copied SVG code.');
	}

	async copyTSX() {
		try {
			await navigator.clipboard.writeText(this.tsx);
		} catch {
			const t = document.createElement('textarea');
			t.value = this.tsx;
			document.body.appendChild(t);
			t.select();
			document.execCommand('copy');
			t.remove();
		}
		this.msg('Copied TSX code.');
	}

	async copySvelte() {
		try {
			await navigator.clipboard.writeText(this.svelte);
		} catch {
			const t = document.createElement('textarea');
			t.value = this.svelte;
			document.body.appendChild(t);
			t.select();
			document.execCommand('copy');
			t.remove();
		}
		this.msg('Copied Svelte component.');
	}

	exportSvelte() {
		return this.saveFile(this.fname('.svelte'), this.svelte);
	}

	exportTSX() {
		return this.saveFile(this.fname('.tsx'), this.tsx);
	}
}

export const editor = new Editor();
