import { ST, boundsOf, normDeg, parseD, r2, rotBounds, uid } from './geometry';
import type { Cap, FillRule, Icon, Shape, ShapeType, Variant, VariantKind } from './types';

export type ShapeInput = Record<string, unknown>;

type Rec = Record<string, unknown>;

const SHAPE_TYPES: ShapeType[] = ['rect', 'ellipse', 'line', 'path', 'subtract', 'group'];
const CAPS: Cap[] = ['round', 'butt', 'square'];
const FILL_RULES: FillRule[] = ['nonzero', 'evenodd'];
const ICON_GRID_SIZES = [16, 24, 32];

const COMMON_KEYS = [
	'id',
	'type',
	'name',
	'fill',
	'stroke',
	'fillOpacity',
	'strokeOpacity',
	'sw',
	'cap',
	'fr',
	'rot'
];

const SHAPE_KEYS: Record<ShapeType, string[]> = {
	rect: [...COMMON_KEYS, 'x', 'y', 'w', 'h', 'rx', 'smooth'],
	ellipse: [...COMMON_KEYS, 'x', 'y', 'w', 'h'],
	line: [...COMMON_KEYS, 'x1', 'y1', 'x2', 'y2'],
	path: [...COMMON_KEYS, 'd', 'rad', 'smooth'],
	subtract: [...COMMON_KEYS, 'children', 'rx', 'smooth'],
	group: [...COMMON_KEYS, 'children']
};

const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
function fail(path: string, msg: string): never {
	throw new Error(`${path}: ${msg}`);
}

function num(v: unknown, path: string): number {
	if (typeof v !== 'number' || !Number.isFinite(v)) fail(path, 'must be a finite number');
	return v;
}

function optNum(v: unknown, path: string): number | undefined {
	if (v === undefined || v === null) return undefined;
	return num(v, path);
}

function optStr(v: unknown, path: string): string | undefined {
	if (v === undefined || v === null) return undefined;
	if (typeof v !== 'string') fail(path, 'must be a string');
	return v;
}

function requiredStr(v: unknown, path: string): string {
	if (typeof v !== 'string' || !v.trim()) fail(path, 'must be a non-empty string');
	return v;
}

function checkKeys(obj: Rec, allowed: string[], path: string) {
	const unknown = Object.keys(obj).filter((k) => !allowed.includes(k));
	if (unknown.length) {
		const hint =
			obj.type === 'rect' && (unknown.includes('width') || unknown.includes('height'))
				? ' (rectangles use x, y, w, h)'
				: obj.type === 'ellipse' && unknown.includes('r')
					? ' (ellipses use x, y, w, h; a circle is x=cx-r, y=cy-r, w=h=2*r)'
					: '';
		fail(
			path,
			`unknown field${unknown.length > 1 ? 's' : ''} ${unknown.map((k) => `"${k}"`).join(', ')}${hint}`
		);
	}
}

function checkOpacity(v: unknown, path: string): number | undefined {
	const n = optNum(v, path);
	if (n === undefined) return undefined;
	if (n < 0 || n > 1) fail(path, 'must be between 0 and 1');
	return n;
}

function checkRad(v: unknown, path: string): Record<number, number> | undefined {
	if (v === undefined || v === null) return undefined;
	if (!isRec(v)) fail(path, 'must be an object mapping point index to radius');
	const out: Record<number, number> = {};
	for (const [key, raw] of Object.entries(v)) {
		if (!/^\d+$/.test(key)) fail(`${path}.${key}`, 'point indices must be non-negative integers');
		const n = num(raw, `${path}.${key}`);
		if (n < 0) fail(`${path}.${key}`, 'must be >= 0');
		out[+key] = r2(n);
	}
	return out;
}

function checkPathD(v: unknown, path: string): string {
	const d = requiredStr(v, path).trim();
	if (/[a-z]/.test(d)) {
		fail(
			path,
			'use absolute uppercase SVG path commands (M, L, A, C, Z), not relative lowercase commands'
		);
	}
	if (/[^MLACZ0-9eE+\-.,\s]/.test(d)) {
		fail(path, 'only M, L, A, C and Z path commands are supported');
	}
	let commands = 0;
	d.replace(/([MLACZ])([^MLACZ]*)/g, (_m, c: string, raw: string) => {
		commands++;
		const args = raw.trim() ? raw.trim().split(/[\s,]+/) : [];
		if (c === 'Z') {
			if (args.length) fail(path, 'Z does not take coordinates');
			return '';
		}
		const nums = args.map(Number);
		if (nums.some((n) => !Number.isFinite(n)))
			fail(path, `invalid number near "${c} ${raw.trim()}"`);
		const need = c === 'C' ? 6 : c === 'A' ? 7 : 2;
		if (!nums.length || nums.length % need !== 0) {
			fail(path, `"${c}" expects a multiple of ${need} numbers, got ${nums.length}`);
		}
		return '';
	});
	if (!commands) fail(path, 'path data is empty');
	if (!/^M/.test(d)) fail(path, 'path data must start with an M command');
	const segs = parseD(d);
	if (!segs.length) fail(path, 'path data is empty');
	return d;
}

function optOneOf<T extends string>(
	v: unknown,
	allowed: readonly T[],
	path: string,
	fallback: T
): T {
	if (v === undefined || v === null) return fallback;
	if (typeof v !== 'string' || !allowed.includes(v as T))
		fail(path, `must be one of ${allowed.map((x) => `"${x}"`).join(', ')}`);
	return v as T;
}

function normalizeShape(raw: unknown, path: string, seen: Set<string>): Shape {
	if (!isRec(raw)) fail(path, 'must be an object');
	const type = raw.type;
	if (typeof type !== 'string' || !SHAPE_TYPES.includes(type as ShapeType))
		fail(`${path}.type`, `must be one of ${SHAPE_TYPES.map((x) => `"${x}"`).join(', ')}`);
	let t = type as ShapeType;
	// Older editor/MCP data can carry line endpoint coordinates with a stale
	// shape type. When the four endpoints are the only geometry present, keep
	// the coordinates by normalizing the shape to a line.
	if (
		t !== 'line' &&
		['x1', 'y1', 'x2', 'y2'].every((key) => key in raw) &&
		!['x', 'y', 'w', 'h', 'd', 'children'].some((key) => key in raw)
	) {
		t = 'line';
	}
	// Older point edits converted shapes to paths without removing their
	// original geometry. The path's `d` is authoritative; discard those stale
	// coordinates when constructing the normalized shape below.
	const allowed =
		t === 'path'
			? [...SHAPE_KEYS.path, 'x', 'y', 'w', 'h', 'rx', 'x1', 'y1', 'x2', 'y2']
			: SHAPE_KEYS[t];
	checkKeys(raw, allowed, path);

	const st = ST();
	const idRaw = optStr(raw.id, `${path}.id`);
	let id = idRaw?.trim();
	if (id) {
		if (seen.has(id)) fail(`${path}.id`, `duplicate shape id "${id}"`);
	} else {
		do id = uid();
		while (seen.has(id));
	}
	seen.add(id);

	const name = optStr(raw.name, `${path}.name`);
	const shape: Shape = {
		id,
		type: t,
		fill: optStr(raw.fill, `${path}.fill`) ?? st.fill,
		stroke: optStr(raw.stroke, `${path}.stroke`) ?? st.stroke,
		fillOpacity: checkOpacity(raw.fillOpacity, `${path}.fillOpacity`) ?? st.fillOpacity,
		strokeOpacity: checkOpacity(raw.strokeOpacity, `${path}.strokeOpacity`) ?? st.strokeOpacity,
		sw: optNum(raw.sw, `${path}.sw`) ?? st.sw,
		cap: optOneOf(raw.cap, CAPS, `${path}.cap`, st.cap),
		fr: optOneOf(raw.fr, FILL_RULES, `${path}.fr`, t === 'subtract' ? 'evenodd' : 'nonzero')
	};
	if (shape.fill === '') fail(`${path}.fill`, 'must be a color or "none"');
	if (shape.stroke === '') fail(`${path}.stroke`, 'must be a color or "none"');
	if (shape.sw < 0) fail(`${path}.sw`, 'must be >= 0');
	if (name !== undefined) shape.name = name;
	const rot = optNum(raw.rot, `${path}.rot`);
	if (rot !== undefined) {
		const n = normDeg(rot);
		if (n) shape.rot = n;
	}

	if (t === 'rect' || t === 'ellipse') {
		shape.x = num(raw.x, `${path}.x`);
		shape.y = num(raw.y, `${path}.y`);
		shape.w = num(raw.w, `${path}.w`);
		shape.h = num(raw.h, `${path}.h`);
		if (t === 'ellipse') {
			// A zero-size ellipse is an intentional dot whose size comes from its stroke.
			if (shape.w < 0) fail(`${path}.w`, 'must be >= 0');
			if (shape.h < 0) fail(`${path}.h`, 'must be >= 0');
		} else {
			if (shape.w <= 0) fail(`${path}.w`, 'must be > 0');
			if (shape.h <= 0) fail(`${path}.h`, 'must be > 0');
		}
		if (t === 'rect') {
			const rx = optNum(raw.rx, `${path}.rx`);
			if (rx !== undefined) {
				if (rx < 0) fail(`${path}.rx`, 'must be >= 0');
				if (rx) shape.rx = r2(rx);
			}
		}
	} else if (t === 'line') {
		shape.x1 = num(raw.x1, `${path}.x1`);
		shape.y1 = num(raw.y1, `${path}.y1`);
		shape.x2 = num(raw.x2, `${path}.x2`);
		shape.y2 = num(raw.y2, `${path}.y2`);
	} else if (t === 'path') {
		shape.d = checkPathD(raw.d, `${path}.d`);
		const rad = checkRad(raw.rad, `${path}.rad`);
		if (rad && Object.keys(rad).length) shape.rad = rad;
	} else {
		if (!Array.isArray(raw.children) || raw.children.length < (t === 'group' ? 1 : 2))
			fail(
				`${path}.children`,
				t === 'group'
					? 'a group needs at least one child shape'
					: 'a subtract shape needs at least two child shapes'
			);
		const radius = optNum(raw.rx, `${path}.rx`);
		if (radius !== undefined) {
			if (radius < 0) fail(`${path}.rx`, 'must be >= 0');
			shape.rx = r2(radius);
		}
		shape.children = raw.children.map((child, i) =>
			normalizeShape(child, `${path}.children[${i}]`, seen)
		);
	}

	const smooth = optNum(raw.smooth, `${path}.smooth`);
	if (smooth !== undefined) {
		if (smooth < 0 || smooth > 1) fail(`${path}.smooth`, 'must be between 0 and 1');
		shape.smooth = smooth;
	}
	return shape;
}

export function normalizeShapeInputs(
	raw: unknown,
	path = 'shapes',
	seen: Set<string> = new Set()
): Shape[] {
	if (!Array.isArray(raw)) fail(path, 'must be an array of shape objects');
	return raw.map((s, i) => normalizeShape(s, `${path}[${i}]`, seen));
}

/** Collect every shape id in a list of shapes (descending into subtract children). */
export function collectShapeIds(shapes: Shape[], out: Set<string> = new Set()): Set<string> {
	for (const s of shapes) {
		out.add(s.id);
		if (s.children) collectShapeIds(s.children, out);
	}
	return out;
}

function normalizeVariant(raw: unknown, path: string, seenShapeIds: Set<string>): Variant {
	if (!isRec(raw)) fail(path, 'must be an object');
	const id = optStr(raw.id, `${path}.id`)?.trim() || uid();
	const name = optStr(raw.name, `${path}.name`)?.trim() || 'Regular';
	if (!Array.isArray(raw.shapes)) fail(`${path}.shapes`, 'must be an array of shapes');
	return {
		id,
		name,
		shapes: raw.shapes.map((s, i) => normalizeShape(s, `${path}.shapes[${i}]`, seenShapeIds))
	};
}

/** Validate and normalize an array of icons (accepts raw JSON from disk/imports). */
export function validateIcons(raw: unknown): Icon[] {
	if (!Array.isArray(raw) || !raw.length) throw new Error('Expected a non-empty array of icons');
	const seenIcons = new Set<string>();
	return raw.map((item, i) => {
		const path = `icons[${i}]`;
		if (!isRec(item)) fail(path, 'must be an object');
		let id = optStr(item.id, `${path}.id`)?.trim();
		if (!id) id = uid();
		if (seenIcons.has(id)) fail(`${path}.id`, `duplicate icon id "${id}"`);
		seenIcons.add(id);
		const name = optStr(item.name, `${path}.name`)?.trim() || 'icon';
		let size: number | undefined;
		if (item.size !== undefined && item.size !== null) {
			size = num(item.size, `${path}.size`);
			if (!Number.isInteger(size) || size <= 0) fail(`${path}.size`, 'must be a positive integer');
		}
		if (!Array.isArray(item.variants) || !item.variants.length)
			fail(`${path}.variants`, 'must contain at least one variant');
		const seenVariants = new Set<string>();
		const seenShapes = new Set<string>();
		const variants = item.variants.map((v, j) => {
			const variant = normalizeVariant(v, `${path}.variants[${j}]`, seenShapes);
			if (seenVariants.has(variant.id))
				fail(`${path}.variants[${j}].id`, `duplicate variant id "${variant.id}"`);
			seenVariants.add(variant.id);
			return variant;
		});
		const icon: Icon = { id, name, variants };
		if (size !== undefined) icon.size = size;
		return icon;
	});
}

export function isAllowedIconGrid(size: number) {
	return ICON_GRID_SIZES.includes(size);
}

/** Create a new variant from an existing one, matching the editor's variant kinds. */
export function variantFromKind(
	source: Variant,
	kind: VariantKind,
	grid: number,
	name?: string
): Variant {
	const clone = (s: Shape): Shape => {
		const o: Shape = { ...s, id: uid() };
		if (s.rad) o.rad = { ...s.rad };
		if (s.children) o.children = s.children.map(clone);
		return o;
	};
	const duotone = (s: Shape): Shape => {
		const o: Shape = { ...s };
		if (s.children) o.children = s.children.map(duotone);
		if (o.type === 'subtract' || o.type === 'group') {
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
			o.fillOpacity = 0.2;
		}
		return o;
	};
	let shapes = source.shapes.map(clone);
	shapes.forEach((s) => {
		if (kind === 'bold') s.sw = Math.min(4, r2(s.sw * 1.5));
		if (kind === 'light') s.sw = r2(1.5 * (grid / 24));
		if (
			kind === 'filled' &&
			s.fill === 'none' &&
			(s.type === 'rect' || s.type === 'ellipse' || (s.type === 'path' && /Z/.test(s.d ?? '')))
		)
			s.fill = s.stroke;
	});
	if (kind === 'duotone') shapes = shapes.map(duotone);
	return {
		id: uid(),
		name:
			name?.trim() ||
			(kind === 'copy' ? source.name + ' copy' : kind[0].toUpperCase() + kind.slice(1)),
		shapes
	};
}

export function findIconRef(icons: Icon[], ref: string): Icon {
	const q = ref.trim();
	const byId = icons.find((i) => i.id === q);
	if (byId) return byId;
	const matches = icons.filter((i) => i.name === q);
	if (matches.length === 1) return matches[0];
	if (matches.length > 1)
		throw new Error(`Multiple icons are named "${q}"; pass one of their ids instead.`);
	const bySlug = icons.filter((i) => i.name.toLowerCase() === q.toLowerCase());
	if (bySlug.length === 1) return bySlug[0];
	throw new Error(`Icon "${q}" was not found.`);
}

export function findVariantRef(icon: Icon, ref?: string): Variant {
	if (ref === undefined || ref === null || ref === '') return icon.variants[0];
	const q = String(ref).trim();
	const byId = icon.variants.find((v) => v.id === q);
	if (byId) return byId;
	const matches = icon.variants.filter((v) => v.name === q);
	if (matches.length === 1) return matches[0];
	if (matches.length > 1)
		throw new Error(`Multiple variants of "${icon.name}" are named "${q}"; pass a variant id.`);
	const ci = icon.variants.filter((v) => v.name.toLowerCase() === q.toLowerCase());
	if (ci.length === 1) return ci[0];
	throw new Error(
		`Variant "${q}" was not found on "${icon.name}". Available: ${icon.variants
			.map((v) => `${v.name} (${v.id})`)
			.join(', ')}`
	);
}

export interface BoundsWarning {
	shapeId: string;
	name?: string;
	message: string;
}

/** Warn about shapes that poke outside the icon's square viewBox. */
export function boundsWarnings(icon: Icon, variant: Variant): BoundsWarning[] {
	const grid = icon.size ?? 24;
	const out: BoundsWarning[] = [];
	const walk = (shapes: Shape[], prefix: string) => {
		shapes.forEach((s) => {
			if (s.type === 'subtract' || s.type === 'group') {
				walk(s.children ?? [], `${prefix}${s.id}/`);
				return;
			}
			const b = rotBounds(s);
			const eps = 0.01;
			if (b.x < -eps || b.y < -eps || b.x + b.w > grid + eps || b.y + b.h > grid + eps) {
				const label = s.name ?? s.id;
				out.push({
					shapeId: s.id,
					name: s.name,
					message: `${prefix}${label} bounds (${r2(b.x)}, ${r2(b.y)}, ${r2(b.w)}×${r2(b.h)}) extend outside the ${grid}×${grid} canvas`
				});
			}
		});
	};
	walk(variant.shapes, '');
	return out;
}

/** Return the shapes whose bounding boxes lie outside the grid too (helper for tools). */
export function outsideBounds(icon: Icon, shape: Shape): boolean {
	const grid = icon.size ?? 24;
	if (shape.type === 'subtract' || shape.type === 'group') return false;
	const b = boundsOf(shape);
	return b.x < 0 || b.y < 0 || b.x + b.w > grid || b.y + b.h > grid;
}

/**
 * Three-way merge icons at icon granularity. Non-conflicting changes on both
 * sides are kept; if both sides changed the same icon, local edits win.
 */
export function mergeIcons(base: Icon[], local: Icon[], remote: Icon[]): Icon[] {
	const baseMap = new Map(base.map((i) => [i.id, i]));
	const remoteMap = new Map(remote.map((i) => [i.id, i]));
	const same = (a: Icon | undefined, b: Icon | undefined) =>
		JSON.stringify(a) === JSON.stringify(b);
	const result: Icon[] = [];
	const handled = new Set<string>();

	for (const icon of local) {
		const id = icon.id;
		handled.add(id);
		const b = baseMap.get(id);
		const r = remoteMap.get(id);
		const localChanged = !same(icon, b);
		const remoteChanged = !same(r, b);
		if (localChanged && remoteChanged) result.push(icon);
		else if (localChanged) result.push(icon);
		else if (remoteChanged) {
			if (r) result.push(r);
			// remote deleted it and local did not change it: keep deleted
		} else result.push(icon);
	}
	for (const icon of remote) {
		if (handled.has(icon.id)) continue;
		handled.add(icon.id);
		const b = baseMap.get(icon.id);
		// Remote additions are kept, and a remote edit revives an icon that was
		// deleted locally. An untouched remote copy of a locally deleted icon
		// stays deleted.
		if (!b || !same(icon, b)) result.push(icon);
	}
	// Icons deleted locally stay deleted unless remote modified them.
	return result.length ? result : local.length ? local : remote;
}
