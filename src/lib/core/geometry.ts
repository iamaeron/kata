import { roundCappedEllipse } from './ellipse-cut';
import { wideEllipseStrokeD } from './ellipse-stroke';
import { roundBoundary } from './round-boundary';
import {
	polylinesOfD,
	ringsOfD,
	ringsToD,
	strokeRegionGroups,
	subtractRegionRings,
	type Ring,
	type Region
} from './boolean';
import type { Box, Corner, Icon, Seg, Shape, Style, SubPath, Variant } from './types';

export const r2 = (n: number) => +(+n).toFixed(2);
export const uid = () => Math.random().toString(36).slice(2, 8);
/** Canvas sizes offered by the editor. */
export const GRID_SIZES = [16, 24, 32];
/** An icon's canvas size, defaulting legacy icons to 24. */
export const gridOf = (i: Icon) => i.size ?? 24;
export const esc = (s: unknown) =>
	String(s).replace(
		/[&<>"']/g,
		(c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
	);
export const slug = (s: unknown) =>
	String(s)
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '') || 'icon';
export const ST = (): Style => ({
	fill: 'none',
	stroke: 'currentColor',
	fillOpacity: 1,
	strokeOpacity: 1,
	sw: 2,
	cap: 'round'
});
export const mk = (type: Shape['type'], g: Partial<Shape>, st: Style): Shape => ({
	id: uid(),
	type,
	...g,
	...st,
	fr: 'nonzero'
});
export const cloneShape = (s: Shape): Shape => ({
	...s,
	id: uid(),
	rad: s.rad ? { ...s.rad } : s.rad,
	children: s.children ? s.children.map(cloneShape) : s.children
});
export const cloneShapes = (a: Shape[]) => a.map(cloneShape);

export type ElMode = 'plain' | 'ed' | 'hit';

export function shapeAttrs(s: Shape, mode: ElMode = 'plain'): Record<string, string | number> {
	let g: Record<string, string | number>;
	if (s.type === 'rect')
		g = {
			x: r2(s.x!),
			y: r2(s.y!),
			width: r2(s.w!),
			height: r2(s.h!),
			rx: r2(Math.min(s.rx || 0, s.w! / 2, s.h! / 2))
		};
	else if (s.type === 'ellipse')
		g = {
			cx: r2(s.x! + s.w! / 2),
			cy: r2(s.y! + s.h! / 2),
			rx: r2(s.w! / 2),
			ry: r2(s.h! / 2)
		};
	else if (s.type === 'line') g = { x1: r2(s.x1!), y1: r2(s.y1!), x2: r2(s.x2!), y2: r2(s.y2!) };
	else g = { d: pd(s) };

	const rot = rotOf(s);
	if (rot) {
		const c = centerOf(s);
		g.transform = `rotate(${rot} ${r2(c[0])} ${r2(c[1])})`;
	}

	if (mode === 'hit')
		return {
			...g,
			fill: 'none',
			stroke: 'rgba(0,0,0,0)',
			'stroke-width': Math.max(s.sw, 1.4),
			'pointer-events': 'stroke',
			'data-id': s.id
		};

	const out: Record<string, string | number> = {
		...g,
		fill: s.fill,
		stroke: s.stroke,
		'stroke-width': r2(s.sw),
		'stroke-linecap': s.cap,
		'stroke-linejoin': s.cap === 'round' ? 'round' : 'miter'
	};
	const fo = s.fillOpacity ?? 1;
	if (s.fill !== 'none' && fo < 1) out['fill-opacity'] = r2(Math.max(0, fo));
	const so = s.strokeOpacity ?? 1;
	if (s.stroke !== 'none' && so < 1) out['stroke-opacity'] = r2(Math.max(0, so));
	if (s.fr === 'evenodd') out['fill-rule'] = 'evenodd';
	if (mode === 'ed') {
		out.class = 'sh';
		out['data-id'] = s.id;
	}
	return out;
}

export type ShapePart = {
	tag: 'rect' | 'ellipse' | 'line' | 'path';
	attrs: Record<string, string | number>;
};

function cappedEllipsePath(s: Shape): string | null {
	const kids = s.children ?? [],
		base = kids[0];
	if (
		s.type !== 'subtract' ||
		kids.length < 2 ||
		base.type !== 'ellipse' ||
		base.fill !== 'none' ||
		s.fill !== 'none' ||
		s.stroke === 'none' ||
		s.sw <= 0 ||
		(s.rx ?? 0) < s.sw / 2
	)
		return null;
	return roundCappedEllipse(base, kids.slice(1).map(shapeRegion), s.sw);
}

/** Split subtract results into painted filled paths (fill and stroke geometry cut independently). */
function subtractParts(s: Shape, mode: ElMode): ShapePart[] {
	const kids = s.children ?? [];
	if (kids.length < 2) return [];
	const base = kids[0];
	const capped = cappedEllipsePath(s);
	if (capped !== null) {
		const d = capped;
		if (!d) return [];
		const attrs: Record<string, string | number> = {
			d,
			fill: 'none',
			stroke: s.stroke,
			'stroke-width': s.sw,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round'
		};
		if ((s.strokeOpacity ?? 1) < 1) attrs['stroke-opacity'] = s.strokeOpacity!;
		if (rotOf(s)) {
			const c = centerOf(s);
			attrs.transform = `rotate(${rotOf(s)} ${c[0]} ${c[1]})`;
		}
		if (mode === 'ed') {
			attrs.class = 'sh';
			attrs['data-id'] = s.id;
		}
		return [{ tag: 'path', attrs }];
	}
	const subRegions = kids.slice(1).map(shapeRegion);
	const paint = basePaintRegions(base);
	const baseFill = paint.fill;
	const baseStroke = paint.stroke;
	const rot = rotOf(s);
	const center = rot ? centerOf(s) : null;
	const parts: ShapePart[] = [];

	const push = (region: Region, color: string, opacity = 1) => {
		const d = roundedSubtractRings(s, subtractRegionRings(region, subRegions));
		if (!d) return;
		const attrs: Record<string, string | number> = {
			d,
			fill: color,
			stroke: 'none',
			'fill-rule': s.fr === 'evenodd' ? 'evenodd' : 'nonzero'
		};
		if (opacity < 1) attrs['fill-opacity'] = r2(Math.max(0, opacity));
		if (rot && center) attrs.transform = `rotate(${rot} ${r2(center[0])} ${r2(center[1])})`;
		if (mode === 'ed') {
			attrs.class = 'sh';
			attrs['data-id'] = s.id;
		}
		parts.push({ tag: 'path', attrs });
	};

	if (base.type === 'subtract' || base.type === 'group') {
		const color = s.fill && s.fill !== 'none' ? s.fill : s.stroke;
		const opacity = s.fill && s.fill !== 'none' ? (s.fillOpacity ?? 1) : (s.strokeOpacity ?? 1);
		if (color && color !== 'none') push(shapeRegion(base), color, opacity);
		return parts;
	}
	// Identical opaque paint has one visible silhouette. Rounding its fill and
	// stroke separately creates mismatched cut corners and slivers between them.
	if (
		baseFill.length &&
		baseStroke.length &&
		s.fill !== 'none' &&
		s.fill === s.stroke &&
		s.sw > 0 &&
		(s.fillOpacity ?? 1) === 1 &&
		(s.strokeOpacity ?? 1) === 1
	) {
		push([...baseFill, ...baseStroke], s.fill);
		return parts;
	}
	if (baseFill.length && s.fill && s.fill !== 'none') push(baseFill, s.fill, s.fillOpacity ?? 1);
	if (baseStroke.length && s.stroke && s.stroke !== 'none' && s.sw > 0)
		push(baseStroke, s.stroke, s.strokeOpacity ?? 1);
	return parts;
}

export function shapeParts(s: Shape, mode: ElMode = 'plain'): ShapePart[] {
	if (s.type === 'group') {
		return (s.children ?? []).flatMap((child) =>
			shapeParts(child, mode).map((part) => {
				const attrs = { ...part.attrs };
				if (mode !== 'plain') attrs['data-id'] = s.id;
				if (rotOf(s)) {
					const c = centerOf(s);
					attrs.transform = `rotate(${rotOf(s)} ${c[0]} ${c[1]}) ${attrs.transform ?? ''}`;
				}
				return { ...part, attrs };
			})
		);
	}
	const wideStroke = wideEllipseStrokeD(s);
	if (wideStroke !== null) {
		// Native wide ellipse strokes can invert their inner edge in browsers,
		// leaving a gap even with an opaque fill. Paint the solid stroke region.
		const attrs = shapeAttrs(
			{
				...s,
				type: 'path',
				d: wideStroke,
				rot: 0,
				fill: s.stroke,
				stroke: 'none',
				sw: 0,
				fillOpacity: s.strokeOpacity ?? 1
			},
			mode
		);
		if (mode === 'hit')
			Object.assign(attrs, { fill: 'rgba(0,0,0,0)', stroke: 'none', 'pointer-events': 'fill' });
		if (rotOf(s)) {
			const c = centerOf(s);
			attrs.transform = `rotate(${rotOf(s)} ${r2(c[0])} ${r2(c[1])})`;
		}
		const parts: ShapePart[] = [];
		if (mode !== 'hit' && s.fill !== 'none' && (s.strokeOpacity ?? 1) < 1)
			parts.push({ tag: 'ellipse', attrs: shapeAttrs({ ...s, stroke: 'none', sw: 0 }, mode) });
		parts.push({ tag: 'path', attrs });
		return parts;
	}

	if (s.type !== 'subtract') {
		const tag =
			s.type === 'rect'
				? 'rect'
				: s.type === 'ellipse'
					? 'ellipse'
					: s.type === 'line'
						? 'line'
						: 'path';
		return [{ tag, attrs: shapeAttrs(s, mode) }];
	}
	if (mode === 'hit') return [{ tag: 'path', attrs: shapeAttrs(s, mode) }];
	return subtractParts(s, mode);
}

export function el(s: Shape, mode?: ElMode): string {
	return shapeParts(s, mode)
		.map(({ tag, attrs }) => {
			const a = Object.entries(attrs)
				.map(([k, v]) => `${k}="${v}"`)
				.join(' ');
			return `<${tag} ${a}/>`;
		})
		.join('');
}

export const svgOf = (v: Variant, n: number, g = 24) =>
	`<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}" viewBox="0 0 ${g} ${g}" fill="none">\n  ${v.shapes
		.map((s) => el(s))
		.join('\n  ')}\n</svg>`;

const TSX_ATTR: Record<string, string> = {
	'stroke-width': 'strokeWidth',
	'stroke-linecap': 'strokeLineCap',
	'stroke-linejoin': 'strokeLineJoin',
	'fill-rule': 'fillRule'
};

/** CamelCase an SVG attribute name for JSX (keeps plain names as-is). */
export function tsxAttr(k: string): string {
	return TSX_ATTR[k] ?? k.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
}

/** React component TSX rendering the variant as an inline SVG icon. */
export function tsxOf(v: Variant, n: number, g = 24): string {
	const raw = slug(v.name) || 'Icon';
	const ident = raw
		.charAt(0)
		.toUpperCase()
		.concat(raw.slice(1).replace(/[^a-zA-Z0-9]/g, ''));
	const shapes = v.shapes
		.flatMap((s) =>
			shapeParts(s, 'plain').map(({ tag, attrs }) => {
				const props = Object.entries(attrs)
					.map(([k, v]) => {
						const key = tsxAttr(k);
						const val = typeof v === 'number' ? v : JSON.stringify(v);
						return `${key}={${val}}`;
					})
					.join(' ');
				return `    <${tag} ${props} />`;
			})
		)
		.join('\n');
	return `import type { SVGProps } from 'react';\n\nexport const ${ident} = (props: SVGProps<SVGSVGElement>) => (\n  <svg\n    xmlns="http://www.w3.org/2000/svg"\n    viewBox="0 0 ${g} ${g}"\n    fill="none"\n    width="${n}"\n    height="${n}"\n    {...props}\n  >\n${shapes}\n  </svg>\n);`;
}

/** Svelte component rendering the variant as an inline SVG icon. */
export function svelteOf(v: Variant, n: number, g = 24): string {
	const shapes = v.shapes
		.flatMap((s) =>
			shapeParts(s, 'plain').map(({ tag, attrs: a }) => {
				const attrs = Object.entries(a)
					.map(([k, val]) => `${k}="${esc(val)}"`)
					.join(' ');
				return `\t<${tag} ${attrs} />`;
			})
		)
		.join('\n');
	return `<script lang="ts">
	import type { SVGAttributes } from 'svelte/elements';

	let {
		size = ${n},
		class: className = '',
		...rest
	}: SVGAttributes<SVGSVGElement> & { size?: number } = $props();
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	width={size}
	height={size}
	viewBox="0 0 ${g} ${g}"
	fill="none"
	class={className}
	{...rest}
>
${shapes}
</svg>
`;
}

export function sprite(list: Icon[]) {
	return (
		`<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n` +
		list
			.flatMap((i) =>
				i.variants.map(
					(v) =>
						`<symbol id="${slug(i.name)}-${slug(v.name)}" viewBox="0 0 ${gridOf(i)} ${gridOf(i)}" fill="none">${v.shapes
							.map((s) => el(s))
							.join('')}</symbol>`
				)
			)
			.join('\n') +
		`\n</svg>`
	);
}

function localD(s: Shape): string {
	if (s.type === 'path' || s.type === 'subtract' || s.type === 'group') return pd(s);
	if (s.type === 'line') return `M ${r2(s.x1!)} ${r2(s.y1!)} L ${r2(s.x2!)} ${r2(s.y2!)}`;
	if (s.type === 'ellipse') {
		const rx = s.w! / 2,
			ry = s.h! / 2,
			cy = s.y! + ry;
		return `M ${r2(s.x!)} ${r2(cy)} A ${r2(rx)} ${r2(ry)} 0 1 0 ${r2(s.x! + s.w!)} ${r2(cy)} A ${r2(rx)} ${r2(ry)} 0 1 0 ${r2(s.x!)} ${r2(cy)} Z`;
	}
	const { x, y, w, h } = s as Required<Pick<Shape, 'x' | 'y' | 'w' | 'h'>>;
	const q = Math.min(s.rx || 0, w / 2, h / 2);
	if (!q)
		return `M ${r2(x)} ${r2(y)} L ${r2(x + w)} ${r2(y)} L ${r2(x + w)} ${r2(y + h)} L ${r2(x)} ${r2(y + h)} Z`;
	const A = (a: number, b: number) => `A ${r2(q)} ${r2(q)} 0 0 1 ${r2(a)} ${r2(b)}`;
	return `M ${r2(x + q)} ${r2(y)} L ${r2(x + w - q)} ${r2(y)} ${A(x + w, y + q)} L ${r2(x + w)} ${r2(y + h - q)} ${A(x + w - q, y + h)} L ${r2(x + q)} ${r2(y + h)} ${A(x, y + h - q)} L ${r2(x)} ${r2(y + q)} ${A(x + q, y)} Z`;
}

/** Path data with the shape's rotation baked in (used for flatten / point editing). */
export function toD(s: Shape): string {
	const d = localD(s);
	const rot = rotOf(s);
	return rot ? rotateD(d, centerOf(s), rot) : d;
}

export function shift(d: string, dx: number, dy: number) {
	return d
		.replace(/([MLAZC])([^MLAZC]*)/g, (_m, c: string, a: string) => {
			if (c === 'Z') return 'Z';
			const n = a
				.trim()
				.split(/[\s,]+/)
				.map(Number);
			if (c === 'A')
				for (let i = 0; i + 6 < n.length; i += 7) {
					n[i + 5] += dx;
					n[i + 6] += dy;
				}
			else
				for (let i = 0; i < n.length; i += 2) {
					n[i] += dx;
					n[i + 1] += dy;
				}
			return c + ' ' + n.map(r2).join(' ') + ' ';
		})
		.replace(/ +/g, ' ')
		.replace(/ Z/g, ' Z')
		.trim();
}

export function moved(o: Shape, dx: number, dy: number): Shape {
	if ((o.type === 'subtract' || o.type === 'group') && o.children)
		return { ...o, children: o.children.map((c) => moved(c, dx, dy)) };
	const s = { ...o };
	if (s.type === 'path') s.d = shift(o.d!, dx, dy);
	else if (s.type === 'line') {
		s.x1! += dx;
		s.x2! += dx;
		s.y1! += dy;
		s.y2! += dy;
	} else {
		s.x! += dx;
		s.y! += dy;
	}
	return s;
}

export function scaled(
	o: Shape,
	bx: number,
	by: number,
	sx: number,
	sy: number,
	nx: number,
	ny: number
): Shape {
	if ((o.type === 'subtract' || o.type === 'group') && o.children)
		return {
			...o,
			children: o.children.map((c) => scaled(c, bx, by, sx, sy, nx, ny))
		};
	const s = { ...o };
	const X = (x: number) => nx + (x - bx) * sx;
	const Y = (y: number) => ny + (y - by) * sy;
	if (s.type === 'path')
		s.d = o
			.d!.replace(/([MLAZC])([^MLAZC]*)/g, (_m, c: string, a: string) => {
				if (c === 'Z') return 'Z';
				const n = a
					.trim()
					.split(/[\s,]+/)
					.map(Number);
				if (c === 'A')
					for (let i = 0; i + 6 < n.length; i += 7) {
						n[i] *= sx;
						n[i + 1] *= sy;
						n[i + 5] = X(n[i + 5]);
						n[i + 6] = Y(n[i + 6]);
					}
				else
					for (let i = 0; i < n.length; i += 2) {
						n[i] = X(n[i]);
						n[i + 1] = Y(n[i + 1]);
					}
				return c + ' ' + n.map(r2).join(' ') + ' ';
			})
			.trim();
	else if (s.type === 'line') {
		s.x1 = X(o.x1!);
		s.x2 = X(o.x2!);
		s.y1 = Y(o.y1!);
		s.y2 = Y(o.y2!);
	} else {
		s.x = X(o.x!);
		s.y = Y(o.y!);
		s.w = o.w! * sx;
		s.h = o.h! * sy;
	}
	return s;
}

/** Uniformly scale a shape about the origin, including stroke weight and corner radii. */
export function scaledBy(o: Shape, k: number): Shape {
	const s = scaled(o, 0, 0, k, k, 0, 0);
	if (o.children) s.children = o.children.map((c) => scaledBy(c, k));
	s.sw = r2(o.sw * k);
	if (o.rx != null) s.rx = r2(o.rx * k);
	if (o.rad) {
		const rad: Record<number, number> = {};
		for (const [i, v] of Object.entries(o.rad)) rad[+i] = r2(v * k);
		s.rad = rad;
	}
	if (s.type === 'line') {
		s.x1 = r2(s.x1!);
		s.y1 = r2(s.y1!);
		s.x2 = r2(s.x2!);
		s.y2 = r2(s.y2!);
	} else if (s.type === 'rect' || s.type === 'ellipse') {
		s.x = r2(s.x!);
		s.y = r2(s.y!);
		s.w = r2(s.w!);
		s.h = r2(s.h!);
	}
	return s;
}

const RAD = Math.PI / 180;

export const normDeg = (d: number) => r2(((d % 360) + 360) % 360);

export function rotPt(p: number[], c: number[], deg: number): number[] {
	if (!deg) return [p[0], p[1]];
	const rad = deg * RAD,
		cos = Math.cos(rad),
		sin = Math.sin(rad),
		dx = p[0] - c[0],
		dy = p[1] - c[1];
	return [c[0] + dx * cos - dy * sin, c[1] + dx * sin + dy * cos];
}

export const rotOf = (s: Shape) => normDeg(s.rot || 0);

/** Center of the shape's unrotated geometry; also the rotation pivot. */
export function centerOf(s: Shape): number[] {
	if (s.type === 'line') return [r2((s.x1! + s.x2!) / 2), r2((s.y1! + s.y2!) / 2)];
	if (s.type === 'path' || s.type === 'subtract' || s.type === 'group') {
		const b = boundsOf(s);
		return [r2(b.x + b.w / 2), r2(b.y + b.h / 2)];
	}
	return [r2(s.x! + s.w! / 2), r2(s.y! + s.h! / 2)];
}

export function boundsOf(s: Shape): Box {
	if (s.type === 'line')
		return {
			x: Math.min(s.x1!, s.x2!),
			y: Math.min(s.y1!, s.y2!),
			w: Math.abs(s.x2! - s.x1!),
			h: Math.abs(s.y2! - s.y1!)
		};
	if (s.type === 'path' || s.type === 'subtract' || s.type === 'group') {
		const d = pd(s);
		const pts = polylinesOfD(d).flatMap((p) => p.pts);
		if (!pts.length) return { x: 0, y: 0, w: 0, h: 0 };
		const xs = pts.map((p) => p[0]),
			ys = pts.map((p) => p[1]);
		const x = Math.min(...xs),
			y = Math.min(...ys);
		return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
	}
	return { x: s.x!, y: s.y!, w: s.w!, h: s.h! };
}

/** Combined axis-aligned bounds of several shapes, rotation included. */
export function boundsOfMany(ss: Shape[]): Box | null {
	let x1 = 1e9,
		y1 = 1e9,
		x2 = -1e9,
		y2 = -1e9;
	ss.forEach((s) => {
		const b = rotBounds(s);
		x1 = Math.min(x1, b.x);
		y1 = Math.min(y1, b.y);
		x2 = Math.max(x2, b.x + b.w);
		y2 = Math.max(y2, b.y + b.h);
	});
	return x1 < 1e9 ? { x: r2(x1), y: r2(y1), w: r2(x2 - x1), h: r2(y2 - y1) } : null;
}

/** Axis-aligned bounds after the shape's rotation is applied. */
export function rotBounds(s: Shape): Box {
	const b = boundsOf(s);
	const rot = rotOf(s);
	if (!rot) return b;
	const c = centerOf(s);
	const pts = [
		[b.x, b.y],
		[b.x + b.w, b.y],
		[b.x, b.y + b.h],
		[b.x + b.w, b.y + b.h]
	].map((p) => rotPt(p, c, rot));
	const xs = pts.map((p) => p[0]),
		ys = pts.map((p) => p[1]);
	const x = Math.min(...xs),
		y = Math.min(...ys);
	return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function rotateD(d: string, c: number[], deg: number): string {
	if (!deg) return d;
	return fmtD(
		parseD(d).map((g) => {
			if (g.c === 'Z') return g;
			const p = rotPt(g.p!, c, deg);
			if (g.c === 'A')
				return { ...g, a: [g.a![0], g.a![1], r2(+(g.a![2] || 0) + deg), g.a![3], g.a![4]], p };
			if (g.c === 'C') {
				const c1 = rotPt(g.a!.slice(0, 2), c, deg);
				const c2 = rotPt(g.a!.slice(2, 4), c, deg);
				return { ...g, a: [...c1, ...c2], p };
			}
			return { ...g, p };
		})
	);
}

/** Rotate a shape by `deg`; with no pivot it spins about its own center. */
export function rotated(s: Shape, deg: number, pivot?: number[]): Shape {
	if (!deg) return s;
	const c = centerOf(s);
	let o: Shape = { ...s, rot: normDeg(rotOf(s) + deg) };
	if (pivot) {
		const q = rotPt(c, pivot, deg);
		const dx = r2(q[0] - c[0]),
			dy = r2(q[1] - c[1]);
		if (dx || dy) o = moved(o, dx, dy);
	}
	return o;
}

export function parseD(d: string): Seg[] {
	const out: Seg[] = [];
	d.replace(/([MLAZC])([^MLAZC]*)/g, (_m, c: string, a: string) => {
		if (c === 'Z') {
			out.push({ c: 'Z' });
			return '';
		}
		const n = a
			.trim()
			.split(/[\s,]+/)
			.map(Number);
		if (c === 'A')
			for (let i = 0; i + 6 < n.length; i += 7)
				out.push({ c: 'A', a: n.slice(i, i + 5), p: [n[i + 5], n[i + 6]] });
		else if (c === 'C')
			for (let i = 0; i + 5 < n.length; i += 6)
				out.push({ c: 'C', a: n.slice(i, i + 4), p: [n[i + 4], n[i + 5]] });
		else
			for (let i = 0; i + 1 < n.length; i += 2)
				out.push({ c: i ? 'L' : (c as 'M' | 'L'), p: [n[i], n[i + 1]] });
		return '';
	});
	return out;
}

export const fmtD = (a: Seg[]) =>
	a
		.map((s) =>
			s.c === 'Z'
				? 'Z'
				: s.c === 'A' || s.c === 'C'
					? `${s.c} ${s.a!.map(r2).join(' ')} ${r2(s.p![0])} ${r2(s.p![1])}`
					: `${s.c} ${r2(s.p![0])} ${r2(s.p![1])}`
		)
		.join(' ');

export const shiftRad = (r: Record<number, number> | undefined, i: number, d: number) => {
	const o: Record<number, number> = {};
	Object.entries(r || {}).forEach(([key, val]) => {
		const k = +key;
		if (d > 0) o[k >= i ? k + 1 : k] = val;
		else if (k !== i) o[k > i ? k - 1 : k] = val;
	});
	return o;
};

export function geom(a: Seg[]): SubPath[] {
	const subs: SubPath[] = [];
	let cur: SubPath | null = null;
	a.forEach((g, i) => {
		if (g.c === 'M') {
			cur = { idx: [i], closed: false };
			subs.push(cur);
		} else if (g.c === 'Z') {
			if (cur) (cur as SubPath).closed = true;
		} else if (cur) (cur as SubPath).idx.push(i);
	});
	return subs;
}

export function cornerOf(A: number[], P: number[], B: number[]): Omit<Corner, 'i'> | null {
	const u = [A[0] - P[0], A[1] - P[1]],
		v = [B[0] - P[0], B[1] - P[1]],
		lu = Math.hypot(u[0], u[1]),
		lv = Math.hypot(v[0], v[1]);
	if (lu < 1e-6 || lv < 1e-6) return null;
	const ux = u[0] / lu,
		uy = u[1] / lu,
		vx = v[0] / lv,
		vy = v[1] / lv,
		cr = ux * vy - uy * vx,
		dt = ux * vx + uy * vy;
	if (Math.abs(cr) < 1e-4) return null;
	const tn = Math.tan(Math.acos(Math.max(-1, Math.min(1, dt))) / 2);
	return { ux, uy, vx, vy, cr, tn, max: (Math.min(lu, lv) / 2) * tn };
}

export function corners(s: Shape): Corner[] {
	if (s.type !== 'path') return [];
	const a = parseD(s.d!);
	if (a.some((g) => g.c === 'A' || g.c === 'C')) return [];
	const out: Corner[] = [];
	geom(a).forEach((sb) => {
		const n = sb.idx.length;
		if (n < 3) return;
		sb.idx.forEach((ix, j) => {
			let pj = j - 1,
				nj = j + 1;
			if (sb.closed) {
				pj = (j + n - 1) % n;
				nj = (j + 1) % n;
			} else if (j === 0 || j === n - 1) return;
			const c = cornerOf(a[sb.idx[pj]].p!, a[ix].p!, a[sb.idx[nj]].p!);
			if (c) out.push({ i: ix, ...c });
		});
	});
	return out;
}

/** Default corner smoothing (0 = plain circular arcs, 1 = full continuous squircle). */
export const DEFAULT_CORNER_SMOOTH = 0.6;

type Vec = { x: number; y: number };
type Cubic = { cp1: Vec; cp2: Vec; end: Vec };
type RCorner =
	| { kind: 'sharp'; point: Vec; start: Vec; end: Vec }
	| { kind: 'arc'; start: Vec; end: Vec; r: number; sw: 0 | 1 }
	| { kind: 'cubic'; start: Vec; end: Vec; segs: Cubic[] };

const vec = (x: number, y: number): Vec => ({ x, y });
const vadd = (a: Vec, b: Vec): Vec => vec(a.x + b.x, a.y + b.y);
const vsub = (a: Vec, b: Vec): Vec => vec(a.x - b.x, a.y - b.y);
const vscale = (v: Vec, s: number): Vec => vec(v.x * s, v.y * s);
const vdot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y;
const vnorm = (v: Vec): Vec => {
	const l = Math.hypot(v.x, v.y);
	return l < 1e-12 ? vec(0, 0) : vec(v.x / l, v.y / l);
};

/** Convert a circular arc into cubic Bézier segments (standard kappa approximation). */
function arcToCubics(center: Vec, radius: number, startAngle: number, sweep: number): Cubic[] {
	if (Math.abs(sweep) < 1e-10) return [];
	const maxSweep = Math.PI / 2;
	if (Math.abs(sweep) > maxSweep + 1e-6) {
		const n = Math.ceil(Math.abs(sweep) / maxSweep);
		const seg = sweep / n;
		const out: Cubic[] = [];
		for (let i = 0; i < n; i++) out.push(...arcToCubics(center, radius, startAngle + i * seg, seg));
		return out;
	}
	const kappa = (4 / 3) * Math.tan(sweep / 4);
	const cosS = Math.cos(startAngle);
	const sinS = Math.sin(startAngle);
	const cosE = Math.cos(startAngle + sweep);
	const sinE = Math.sin(startAngle + sweep);
	const p0 = vadd(center, vec(cosS * radius, sinS * radius));
	const p3 = vadd(center, vec(cosE * radius, sinE * radius));
	const d0 = vec(-sinS, cosS);
	const d3 = vec(-sinE, cosE);
	return [
		{
			cp1: vadd(p0, vscale(d0, kappa * radius)),
			cp2: vsub(p3, vscale(d3, kappa * radius)),
			end: p3
		}
	];
}

/** Resolve per-corner edge budgets so neighbouring rounded corners share edges cleanly. */
function resolveBudgets(
	demands: { q: number; p: number }[],
	edges: number[],
	closed: boolean
): number[] {
	const n = demands.length;
	const maxP = demands.map((d) => d.p);
	const allowNext = maxP.slice();
	const allowPrev = maxP.slice();
	const count = closed ? n : n - 1;
	for (let i = 0; i < count; i++) {
		const j = (i + 1) % n;
		const edgeLen = edges[i];
		const di = maxP[i];
		const dj = maxP[j];
		const total = di + dj;
		if (total > edgeLen && total > 1e-6) {
			allowNext[i] = edgeLen * (di / total);
			allowPrev[j] = edgeLen * (dj / total);
		} else {
			allowNext[i] = di;
			allowPrev[j] = dj;
		}
	}
	const budgets = new Array<number>(n);
	for (let i = 0; i < n; i++) budgets[i] = Math.min(maxP[i], allowNext[i], allowPrev[i]);
	return budgets;
}

function roundedCorner(
	prev: Vec,
	curr: Vec,
	next: Vec,
	radius: number,
	smoothing: number,
	budget: number
): RCorner {
	const sharp = (): RCorner => ({ kind: 'sharp', point: curr, start: curr, end: curr });
	const dirIn = vnorm(vsub(prev, curr));
	const dirOut = vnorm(vsub(next, curr));
	const d = Math.max(-1, Math.min(1, vdot(dirIn, dirOut)));
	const phi = Math.acos(d);
	const halfPhi = phi / 2;
	if (halfPhi < 1e-6 || Math.abs(phi - Math.PI) < 1e-6 || radius < 1e-6) return sharp();

	const sinHalf = Math.sin(halfPhi);
	const tanHalf = Math.tan(halfPhi);
	let q = radius / tanHalf;
	let xi = Math.max(0, Math.min(1, smoothing));
	if (q > budget) {
		q = budget;
		xi = 0;
	} else {
		const p = (1 + xi) * q;
		if (p > budget) xi = Math.max(0, budget / q - 1);
	}
	const p = (1 + xi) * q;
	const effectiveRadius = q * tanHalf;
	if (effectiveRadius < 1e-6 || q < 1e-6) return sharp();

	const bisector = vnorm(vadd(dirIn, dirOut));
	const center = vadd(curr, vscale(bisector, effectiveRadius / sinHalf));
	const tangentIn = vadd(curr, vscale(dirIn, q));
	const tangentOut = vadd(curr, vscale(dirOut, q));
	const radialIn = vnorm(vsub(tangentIn, center));
	const radialOut = vnorm(vsub(tangentOut, center));
	const startAngle = Math.atan2(radialIn.y, radialIn.x);
	const endAngle = Math.atan2(radialOut.y, radialOut.x);
	const turn = Math.PI - phi;
	let sweep = endAngle - startAngle;
	// Positive sweep in SVG's screen coordinate system (y down).
	const ccw = vdot(vec(-radialIn.y, radialIn.x), vscale(dirIn, -1)) > 0;
	if (ccw) {
		while (sweep < 0) sweep += 2 * Math.PI;
		if (sweep > 2 * Math.PI - 1e-6) sweep -= 2 * Math.PI;
	} else {
		while (sweep > 0) sweep -= 2 * Math.PI;
		if (sweep < -2 * Math.PI + 1e-6) sweep += 2 * Math.PI;
	}

	if (xi < 1e-6)
		return {
			kind: 'arc',
			start: tangentIn,
			end: tangentOut,
			r: effectiveRadius,
			sw: sweep > 0 ? 1 : 0
		};

	const beta = (turn / 2) * xi;
	const t = effectiveRadius * Math.tan(beta / 2);
	const aPlusB = p - (q - t);
	const b = aPlusB / 3;
	const a = 2 * b;
	const reducedSweep = sweep * (1 - xi);
	const midAngle = startAngle + sweep / 2;
	const rStart = midAngle - reducedSweep / 2;
	const rEnd = rStart + reducedSweep;
	const arcSegments =
		Math.abs(reducedSweep) > 1e-6 ? arcToCubics(center, effectiveRadius, rStart, reducedSweep) : [];
	const arcStartPt = vadd(
		center,
		vec(Math.cos(rStart) * effectiveRadius, Math.sin(rStart) * effectiveRadius)
	);
	const arcEndPt = vadd(
		center,
		vec(Math.cos(rEnd) * effectiveRadius, Math.sin(rEnd) * effectiveRadius)
	);
	return {
		kind: 'cubic',
		start: vadd(curr, vscale(dirIn, p)),
		end: vadd(curr, vscale(dirOut, p)),
		segs: [
			{
				cp1: vadd(curr, vscale(dirIn, p - a)),
				cp2: vadd(curr, vscale(dirIn, q - t)),
				end: arcStartPt
			},
			...arcSegments,
			{
				cp1: vadd(curr, vscale(dirOut, q - t)),
				cp2: vadd(curr, vscale(dirOut, p - a)),
				end: vadd(curr, vscale(dirOut, p))
			}
		]
	};
}

export function roundD(s: Shape) {
	const a = parseD(s.d!),
		cs: Record<number, Corner> = {},
		out: Seg[] = [];
	corners(s).forEach((c) => (cs[c.i] = c));
	const smoothing = Math.max(0, Math.min(1, s.smooth ?? DEFAULT_CORNER_SMOOTH));
	geom(a).forEach((sb) => {
		const n = sb.idx.length;
		if (!n) return;
		const pts = sb.idx.map((i) => a[i].p!);
		if (n < 2) {
			out.push({ c: 'M', p: pts[0] });
			if (sb.closed) out.push({ c: 'Z' });
			return;
		}
		const radius = sb.idx.map((ix, j) => {
			if (!sb.closed && (j === 0 || j === n - 1)) return 0;
			const c = cs[ix];
			return c ? +(s.rad?.[ix] ?? 0) : 0;
		});
		const demands = sb.idx.map((ix, j) => {
			const c = cs[ix];
			const r = radius[j];
			if (!c || r <= 0.001) return { q: 0, p: 0 };
			const q = r / c.tn;
			return { q, p: (1 + smoothing) * q };
		});
		const edges: number[] = [];
		const edgeCount = sb.closed ? n : n - 1;
		for (let i = 0; i < edgeCount; i++) {
			const p0 = pts[i];
			const p1 = pts[(i + 1) % n];
			edges.push(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]));
		}
		const budgets = resolveBudgets(demands, edges, sb.closed);
		const cornersR: RCorner[] = pts.map((p, j) => {
			if (radius[j] <= 0.001 || !cs[sb.idx[j]]) {
				const v = vec(p[0], p[1]);
				return { kind: 'sharp', point: v, start: v, end: v };
			}
			const prev = pts[sb.closed ? (j - 1 + n) % n : j - 1];
			const next = pts[sb.closed ? (j + 1) % n : j + 1];
			return roundedCorner(
				vec(prev[0], prev[1]),
				vec(p[0], p[1]),
				vec(next[0], next[1]),
				radius[j],
				smoothing,
				budgets[j]
			);
		});

		const emitCorner = (c: RCorner) => {
			if (c.kind === 'arc') {
				out.push({ c: 'A', a: [r2(c.r), r2(c.r), 0, 0, c.sw], p: [r2(c.end.x), r2(c.end.y)] });
			} else if (c.kind === 'cubic') {
				for (const seg of c.segs)
					out.push({
						c: 'C',
						a: [r2(seg.cp1.x), r2(seg.cp1.y), r2(seg.cp2.x), r2(seg.cp2.y)],
						p: [r2(seg.end.x), r2(seg.end.y)]
					});
			}
		};
		const lineTo = (from: RCorner, to: RCorner) => {
			if (Math.hypot(to.start.x - from.end.x, to.start.y - from.end.y) > 1e-4)
				out.push({ c: 'L', p: [r2(to.start.x), r2(to.start.y)] });
		};

		out.push({ c: 'M', p: [r2(cornersR[0].end.x), r2(cornersR[0].end.y)] });
		const steps = sb.closed ? n : n - 1;
		for (let i = 0; i < steps; i++) {
			const next = cornersR[(i + 1) % n];
			lineTo(cornersR[i], next);
			emitCorner(next);
		}
		if (sb.closed) out.push({ c: 'Z' });
	});
	return fmtD(out);
}

function basePaintRegions(s: Shape): { fill: Region; stroke: Region } {
	const d = toD(s);
	if (!d) return { fill: [], stroke: [] };
	const fill: Region = [];
	if (s.fill && s.fill !== 'none') {
		const rings = ringsOfD(d);
		if (rings.length) fill.push({ rings });
	}
	const stroke: Region = [];
	if (s.stroke && s.stroke !== 'none' && s.sw > 0) {
		const wideStroke = wideEllipseStrokeD(s);
		if (wideStroke !== null)
			stroke.push({
				rings: ringsOfD(rotOf(s) ? rotateD(wideStroke, centerOf(s), rotOf(s)) : wideStroke)
			});
		else for (const poly of polylinesOfD(d)) stroke.push(...strokeRegionGroups(poly, s.sw, s.cap));
	}
	return { fill, stroke };
}

function shapeRegion(s: Shape): Region {
	if (s.type === 'group') return [{ rings: ringsOfD(toD(s)) }];
	if (s.type === 'subtract') {
		const capped = cappedEllipsePath(s);
		if (capped !== null)
			return capped
				? basePaintRegions({ ...s, type: 'path', d: capped, fill: 'none', rad: undefined }).stroke
				: [];
		const kids = s.children ?? [];
		if (kids.length < 2) return [];
		return [{ rings: ringsOfD(pd(s)) }];
	}
	const { fill, stroke } = basePaintRegions(s);
	return [...fill, ...stroke];
}

/** Round the final boolean boundary, including corners introduced by cutters. */
function roundedSubtractRings(s: Shape, rings: Ring[]): string {
	if (!(s.rx && s.rx > 0)) return ringsToD(rings);
	// Preserve intersection precision until corners are fitted. Serializing to
	// two-decimal SVG first introduces tiny jogs that falsely clamp nearby radii.
	return roundBoundary(rings, s.rx, s.smooth ?? DEFAULT_CORNER_SMOOTH);
}

export function pd(s: Shape): string {
	if (s.type === 'group')
		return ringsToD(subtractRegionRings((s.children ?? []).flatMap(shapeRegion), []));
	if (s.type === 'subtract') {
		if (cappedEllipsePath(s) !== null)
			return ringsToD(subtractRegionRings(shapeRegion({ ...s, rot: 0 }), []));
		const kids = s.children ?? [];
		if (kids.length < 2) return '';
		return roundedSubtractRings(
			s,
			subtractRegionRings(shapeRegion(kids[0]), kids.slice(1).map(shapeRegion))
		);
	}
	return s.rad && Object.values(s.rad).some((v) => v > 0) && corners(s).length ? roundD(s) : s.d!;
}

/** Boolean-subtract shapes from a base shape, returning path data. */
export function subtractShapes(base: Shape, subs: Shape[]): string {
	return ringsToD(subtractRegionRings(shapeRegion(base), subs.map(shapeRegion)));
}

export function radTargets(s: Shape | undefined | null, pi: number | null): number[] | null {
	if (!s) return null;
	if (s.type === 'subtract') return pi == null && s.children && s.children.length >= 2 ? [0] : null;
	if (s.type === 'rect') return pi == null && s.w! > 0 && s.h! > 0 ? [0] : null;
	const l = corners(s)
		.map((x) => x.i)
		.filter((i) => pi == null || i === pi);
	return l.length ? l : null;
}
