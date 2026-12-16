import { SvelteSet } from 'svelte/reactivity';
import {
	centerOf,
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
	svgOf,
	toD,
	tsxOf,
	uid
} from './geometry';
import { seed } from './seed';
import type { Box, Icon, Shape, Style, Tool, Variant, VariantKind } from './types';

type Saver = { save: (o: { filename: string; data: string | Blob }) => Promise<unknown> };

export class Editor {
	icons = $state<Icon[]>([]);
	iconId = $state('');
	variantId = $state('');
	sel = new SvelteSet<string>();
	tool = $state<Tool>('select');
	step = $state(1);
	keys = $state(true);
	style = $state<Style>(ST());
	pen = $state<{ pts: number[][] } | null>(null);
	draft = $state<Shape | null>(null);
	cursor = $state<number[] | null>(null);
	edit = $state<{ id: string; pi: number | null } | null>(null);
	box = $state<Box | null>(null);
	message = $state('');
	size = $state(24);
	pngColor = $state('#161824');

	undoStack: string[] = [];
	redoStack: string[] = [];
	dl: Saver | null = null;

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
		return this.shapes.filter((s) => this.sel.has(s.id));
	}

	get editShape(): Shape | undefined {
		return this.edit ? this.shapes.find((s) => s.id === this.edit!.id) : undefined;
	}

	get code(): string {
		return svgOf(this.variant, this.size);
	}

	get tsx(): string {
		return tsxOf(this.variant, this.size);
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
		const keep = [...this.sel].filter((id) => this.shapes.some((s) => s.id === id));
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
	}

	selectVariant(id: string) {
		this.variantId = id;
		this.sel.clear();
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

	dupIcon() {
		this.mutate(() => {
			const src = this.icon;
			const i: Icon = {
				id: uid(),
				name: src.name + '-copy',
				variants: src.variants.map((v) => ({
					id: uid(),
					name: v.name,
					shapes: cloneShapes(v.shapes)
				}))
			};
			this.icons.push(i);
			this.iconId = i.id;
			this.variantId = i.variants[0].id;
			this.sel.clear();
		});
	}

	delIcon() {
		if (this.icons.length < 2) {
			this.msg('Keep at least one icon.');
			return;
		}
		this.mutate(() => {
			const idx = this.icons.findIndex((i) => i.id === this.iconId);
			this.icons.splice(idx, 1);
			this.iconId = this.icons[0].id;
			this.variantId = this.icons[0].variants[0].id;
			this.sel.clear();
		});
	}

	renameIcon(name: string) {
		this.mutate(() => (this.icon.name = name.trim() || 'icon'));
	}

	renameVariant(name: string) {
		this.mutate(() => (this.variant.name = name.trim() || 'Variant'));
	}

	addVariant(kind: VariantKind) {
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
				shapes: n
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
			this.variant.shapes = this.shapes.filter((s) => !this.sel.has(s.id));
			this.sel.clear();
		});
	}

	dupShapes() {
		if (!this.sel.size) return;
		this.mutate(() => {
			const c = this.selShapes.map((s) => ({ ...moved(s, 1, 1), id: uid() }));
			this.variant.shapes.push(...c);
			this.setSel(c.map((s) => s.id));
		});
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
		let t = this.selShapes;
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

	snapShapes() {
		const q = this.step || 0.5;
		const f = (v: number) => r2(Math.round(v / q) * q);
		const t = this.selShapes.length ? this.selShapes : this.shapes;
		if (!t.length) return;
		this.mutate(() =>
			t.forEach((s) => {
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
			})
		);
		this.msg('Snapped to the grid.');
	}

	/* ---------- properties ---------- */
	setProp(k: string, v: unknown) {
		if (!this.sel.size) {
			(this.style as unknown as Record<string, unknown>)[k] = v;
			return;
		}
		this.mutate(() =>
			this.selShapes.forEach((s) => ((s as unknown as Record<string, unknown>)[k] = v))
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
			this.variant.shapes = this.shapes.map((s) =>
				this.sel.has(s.id) ? rotated(s, deg, p) : s
			);
		});
	}

	/** Set an absolute angle on each selected shape, spinning about its own center. */
	setRot(deg: number) {
		if (!this.sel.size) return;
		this.mutate(() => {
			this.variant.shapes = this.shapes.map((s) =>
				this.sel.has(s.id) ? rotated(s, normDeg(deg) - rotOf(s)) : s
			);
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
			this.variant.shapes = this.shapes.map((s) => {
				if (!this.sel.has(s.id)) return s;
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
		const s = this.shapes.find((x) => x.id === id);
		if (!s) return;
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
			this.edit = { id, pi: null };
		});
		this.msg(
			'Editing points: drag to move, click a small circle to add one, Delete removes the selected point, Esc finishes.'
		);
	}

	delPt() {
		const s = this.editShape;
		if (!s || this.edit!.pi == null) return;
		const a = parseD(s.d!);
		const i = this.edit!.pi;
		if (a.filter((x) => x.p).length < 3) {
			this.msg('A path needs at least two points.');
			return;
		}
		this.mutate(() => {
			const [r] = a.splice(i, 1);
			if (r.c === 'M' && a[i] && (a[i].c === 'L' || a[i].c === 'A')) a[i] = { ...a[i], c: 'M' };
			s.rad = shiftRad(s.rad, i, -1);
			s.d = fmtD(a);
			this.edit!.pi = null;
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

	exportTSX() {
		return this.saveFile(this.fname('.tsx'), this.tsx);
	}
}

export const editor = new Editor();
