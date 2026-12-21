import type { Seg } from './types';

export type Pt = [number, number];
export type Ring = Pt[];
export type RegionGroup = { rings: Ring[]; fillRule?: 'nonzero' };
export type Region = RegionGroup[];
export type Polyline = { pts: Pt[]; closed: boolean };

const r2 = (n: number) => +(+n).toFixed(2);

/** Parse the small M/L/A/C/Z path grammar used by the editor. */
function parseD(d: string): Seg[] {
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

/** Flatten an SVG arc segment into line points (excluding its start point). */
function flattenArc(p1: Pt, a: number[], p2: Pt): Pt[] {
	let [rx, ry, phiDeg, fa, fs] = a;
	rx = Math.abs(rx);
	ry = Math.abs(ry);
	if (!rx || !ry) return [p2];
	const phi = (phiDeg * Math.PI) / 180;
	const cos = Math.cos(phi);
	const sin = Math.sin(phi);
	const dx = (p1[0] - p2[0]) / 2;
	const dy = (p1[1] - p2[1]) / 2;
	const x1p = cos * dx + sin * dy;
	const y1p = -sin * dx + cos * dy;
	const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
	if (lambda > 1) {
		const k = Math.sqrt(lambda);
		rx *= k;
		ry *= k;
	}
	const rx2 = rx * rx;
	const ry2 = ry * ry;
	const den = rx2 * y1p * y1p + ry2 * x1p * x1p;
	if (den < 1e-12) return [p2];
	const num = rx2 * ry2 - rx2 * y1p * y1p - ry2 * x1p * x1p;
	const coef = (fa !== fs ? 1 : -1) * Math.sqrt(Math.max(0, num / den));
	const cxp = (coef * rx * y1p) / ry;
	const cyp = (-coef * ry * x1p) / rx;
	const cx = cos * cxp - sin * cyp + (p1[0] + p2[0]) / 2;
	const cy = sin * cxp + cos * cyp + (p1[1] + p2[1]) / 2;
	const ux = (x1p - cxp) / rx;
	const uy = (y1p - cyp) / ry;
	const vx = (-x1p - cxp) / rx;
	const vy = (-y1p - cyp) / ry;
	const theta = Math.atan2(uy, ux);
	let delta = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
	if (!fs && delta > 0) delta -= 2 * Math.PI;
	else if (fs && delta < 0) delta += 2 * Math.PI;
	const step = (4 * Math.PI) / 180;
	const n = Math.max(1, Math.ceil(Math.abs(delta) / step));
	const out: Pt[] = [];
	for (let i = 1; i <= n; i++) {
		const t = theta + (delta * i) / n;
		const ct = Math.cos(t);
		const st = Math.sin(t);
		out.push([cx + cos * rx * ct - sin * ry * st, cy + sin * rx * ct + cos * ry * st]);
	}
	if (out.length) out[out.length - 1] = [p2[0], p2[1]];
	return out;
}

/** Flatten a cubic Bézier segment into line points (excluding its start point). */
function flattenCubic(p1: Pt, c1: Pt, c2: Pt, p2: Pt, depth = 0): Pt[] {
	const flatness = (p: Pt, a: Pt, b: Pt) => {
		const dx = b[0] - a[0];
		const dy = b[1] - a[1];
		const l = Math.hypot(dx, dy);
		if (l < 1e-12) return Math.hypot(p[0] - a[0], p[1] - a[1]);
		return Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l;
	};
	if (depth >= 10 || (flatness(c1, p1, p2) < 0.01 && flatness(c2, p1, p2) < 0.01)) return [p2];
	const m = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
	const p01 = m(p1, c1);
	const p12 = m(c1, c2);
	const p23 = m(c2, p2);
	const p012 = m(p01, p12);
	const p123 = m(p12, p23);
	const mid = m(p012, p123);
	return [
		...flattenCubic(p1, p01, p012, mid, depth + 1),
		...flattenCubic(mid, p123, p23, p2, depth + 1)
	];
}

function cleanRing(ring: Ring): Ring {
	const out: Ring = [];
	for (const p of ring) {
		const last = out[out.length - 1];
		if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 1e-7) continue;
		out.push(p);
	}
	if (
		out.length > 1 &&
		Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 1e-7
	)
		out.pop();
	return out;
}

/** Convert path data into closed polygon rings (even-odd fill). */
export function ringsOfD(d: string): Ring[] {
	const segs = parseD(d);
	const rings: Ring[] = [];
	let cur: Ring | null = null;
	let prev: Pt | null = null;
	const flush = () => {
		if (cur) {
			const r = cleanRing(cur);
			if (r.length >= 3) rings.push(r);
		}
		cur = null;
	};
	for (const g of segs) {
		if (g.c === 'M') {
			flush();
			const p: Pt = [g.p![0], g.p![1]];
			cur = [p];
			prev = p;
		} else if (g.c === 'Z') {
			flush();
			prev = null;
		} else {
			if (!cur || !prev) continue;
			const p: Pt = [g.p![0], g.p![1]];
			if (g.c === 'A') {
				for (const q of flattenArc(prev, g.a!, p)) cur.push(q);
			} else if (g.c === 'C') {
				const [x1, y1, x2, y2] = g.a!;
				for (const q of flattenCubic(prev, [x1, y1], [x2, y2], p)) cur.push(q);
			} else {
				cur.push(p);
			}
			prev = p;
		}
	}
	flush();
	return rings;
}

function pointInRings(p: Pt, rings: Ring[], fillRule?: 'nonzero'): boolean {
	let inside = false;
	let winding = 0;
	for (const ring of rings) {
		for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
			const xi = ring[i][0];
			const yi = ring[i][1];
			const xj = ring[j][0];
			const yj = ring[j][1];
			if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) {
				inside = !inside;
				winding += yj > yi ? 1 : -1;
			}
		}
	}
	return fillRule === 'nonzero' ? winding !== 0 : inside;
}

type Edge = { a: Pt; b: Pt; ts: number[] };

const EPS = 1e-9;
const cross = (ax: number, ay: number, bx: number, by: number) => ax * by - ay * bx;

/** Extract flattened polylines from path data, preserving open vs closed subpaths. */
export function polylinesOfD(d: string): Polyline[] {
	const segs = parseD(d);
	const out: Polyline[] = [];
	let cur: Pt[] | null = null;
	let prev: Pt | null = null;
	let closed = false;
	const flush = () => {
		if (!cur) return;
		const pts: Pt[] = [];
		for (const p of cur) {
			const last = pts[pts.length - 1];
			if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 1e-7) continue;
			pts.push(p);
		}
		if (
			pts.length > 1 &&
			Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1e-7
		)
			pts.pop();
		if (pts.length >= 2) out.push({ pts, closed });
		cur = null;
		prev = null;
		closed = false;
	};
	for (const g of segs) {
		if (g.c === 'M') {
			flush();
			const p: Pt = [g.p![0], g.p![1]];
			cur = [p];
			prev = p;
			closed = false;
		} else if (g.c === 'Z') {
			if (cur) {
				closed = true;
				flush();
			}
		} else {
			if (!cur || !prev) continue;
			const p: Pt = [g.p![0], g.p![1]];
			if (g.c === 'A') for (const q of flattenArc(prev, g.a!, p)) cur.push(q);
			else if (g.c === 'C') {
				const [x1, y1, x2, y2] = g.a!;
				for (const q of flattenCubic(prev, [x1, y1], [x2, y2], p)) cur.push(q);
			} else cur.push(p);
			prev = p;
		}
	}
	flush();
	return out;
}

const unit = (a: Pt): Pt => {
	const l = Math.hypot(a[0], a[1]);
	return l < 1e-12 ? [0, 0] : [a[0] / l, a[1] / l];
};
const leftNormal = (d: Pt): Pt => [-d[1], d[0]];

function arcVec(c: Pt, v: Pt, sweep: number): Pt[] {
	const r = Math.hypot(v[0], v[1]);
	if (r < 1e-12) return [c];
	const a0 = Math.atan2(v[1], v[0]);
	const n = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 18)));
	const out: Pt[] = [];
	for (let i = 0; i <= n; i++) {
		const a = a0 + sweep * (i / n);
		out.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]);
	}
	return out;
}

/** Join two consecutive offset edges at vertex p. */
function offsetJoin(p: Pt, dPrev: Pt, dCur: Pt, h: number, side: number, roundJoin: boolean): Pt[] {
	const lp = leftNormal(dPrev);
	const lc = leftNormal(dCur);
	const vp: Pt = [lp[0] * h * side, lp[1] * h * side];
	const vc: Pt = [lc[0] * h * side, lc[1] * h * side];
	const den = cross(dPrev[0], dPrev[1], dCur[0], dCur[1]);
	const dot = dPrev[0] * dCur[0] + dPrev[1] * dCur[1];
	if (Math.abs(den) < 1e-9) {
		if (dot > 0) return [[p[0] + vc[0], p[1] + vc[1]]];
		return [[p[0] + vc[0], p[1] + vc[1]]];
	}
	const inner = side * den > 0;
	if (!inner && roundJoin) {
		const da = Math.atan2(cross(vp[0], vp[1], vc[0], vc[1]), vp[0] * vc[0] + vp[1] * vc[1]);
		return arcVec(p, vp, da);
	}
	// Miter intersection of the two offset lines.
	const diff: Pt = [vc[0] - vp[0], vc[1] - vp[1]];
	const t = cross(diff[0], diff[1], dCur[0], dCur[1]) / den;
	return [[p[0] + vp[0] + dPrev[0] * t, p[1] + vp[1] + dPrev[1] * t]];
}

function offsetClosedLoop(pts: Pt[], h: number, side: number, roundJoin: boolean): Ring {
	const n = pts.length;
	if (n < 2) return [];
	const dirs: Pt[] = [];
	for (let i = 0; i < n; i++) {
		const a = pts[i];
		const b = pts[(i + 1) % n];
		const d = unit([b[0] - a[0], b[1] - a[1]]);
		if (Math.hypot(d[0], d[1]) < 1e-9) return [];
		dirs.push(d);
	}
	const out: Pt[] = [];
	for (let i = 0; i < n; i++) {
		const prev = (i - 1 + n) % n;
		const j = offsetJoin(pts[i], dirs[prev], dirs[i], h, side, roundJoin);
		for (const q of j) out.push(q);
	}
	return cleanRing(out);
}

function offsetOpenChain(pts: Pt[], h: number, side: number, roundJoin: boolean): Pt[] {
	const n = pts.length;
	if (n < 2) return [];
	const dirs: Pt[] = [];
	for (let i = 0; i < n - 1; i++) {
		dirs.push(unit([pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]]));
	}
	const out: Pt[] = [];
	const l0 = leftNormal(dirs[0]);
	out.push([pts[0][0] + l0[0] * h * side, pts[0][1] + l0[1] * h * side]);
	for (let i = 1; i < n - 1; i++) {
		const j = offsetJoin(pts[i], dirs[i - 1], dirs[i], h, side, roundJoin);
		for (const q of j) out.push(q);
	}
	const ll = leftNormal(dirs[n - 2]);
	out.push([pts[n - 1][0] + ll[0] * h * side, pts[n - 1][1] + ll[1] * h * side]);
	return out;
}

function strokeOpenRing(pts: Pt[], h: number, cap: string, roundJoin: boolean): Ring {
	const n = pts.length;
	if (n < 2) return [];
	const chainP = offsetOpenChain(pts, h, 1, roundJoin);
	const chainM = offsetOpenChain(pts, h, -1, roundJoin);
	if (!chainP.length || !chainM.length) return [];
	const last = pts[n - 1];
	const dLast = unit([last[0] - pts[n - 2][0], last[1] - pts[n - 2][1]]);
	const lLast = leftNormal(dLast);
	const vEndP: Pt = [lLast[0] * h, lLast[1] * h];
	const vEndM: Pt = [-lLast[0] * h, -lLast[1] * h];
	const first = pts[0];
	const dFirst = unit([pts[1][0] - first[0], pts[1][1] - first[1]]);
	const lFirst = leftNormal(dFirst);
	const out: Pt[] = [...chainP];
	if (cap === 'round') {
		const arc = arcVec(last, vEndP, -Math.PI);
		for (const p of arc.slice(1)) out.push(p);
	} else if (cap === 'square') {
		out.push([last[0] + vEndP[0] + dLast[0] * h, last[1] + vEndP[1] + dLast[1] * h]);
		out.push([last[0] + vEndM[0] + dLast[0] * h, last[1] + vEndM[1] + dLast[1] * h]);
	}
	for (const p of [...chainM].reverse()) out.push(p);
	if (cap === 'round') {
		const vStartM: Pt = [-lFirst[0] * h, -lFirst[1] * h];
		const arc = arcVec(first, vStartM, -Math.PI);
		for (const p of arc.slice(1)) out.push(p);
	} else if (cap === 'square') {
		out.push([first[0] - lFirst[0] * h - dFirst[0] * h, first[1] - lFirst[1] * h - dFirst[1] * h]);
		out.push([first[0] + lFirst[0] * h - dFirst[0] * h, first[1] + lFirst[1] * h - dFirst[1] * h]);
	}
	return cleanRing(out);
}

/** Stroke band for one flattened subpath. Overlapping stroke coverage stays painted. */
export function strokeRegionGroups(poly: Polyline, sw: number, cap = 'round'): RegionGroup[] {
	const h = sw / 2;
	if (h <= 0 || poly.pts.length < 2) return [];
	const roundJoin = cap === 'round';
	if (poly.closed) {
		const a = offsetClosedLoop(poly.pts, h, 1, roundJoin);
		const b = offsetClosedLoop(poly.pts, h, -1, roundJoin);
		// Offset loops can fold over themselves when a concave curve is tighter
		// than half the stroke width. Nonzero winding fills those overlaps instead
		// of punching parity holes in them. Reverse one loop to retain the center.
		const rings = [a, b.reverse()].filter((r) => r.length >= 3);
		return rings.length ? [{ rings, fillRule: 'nonzero' }] : [];
	}
	const r = strokeOpenRing(poly.pts, h, cap, roundJoin);
	return r.length >= 3 ? [{ rings: [r], fillRule: 'nonzero' }] : [];
}

export function ringsToD(rings: Ring[]): string {
	return rings
		.map((ring) => {
			const parts = ring.map((p, i) => `${i ? 'L' : 'M'} ${r2(p[0])} ${r2(p[1])}`);
			return parts.join(' ') + ' Z';
		})
		.join(' ');
}

/** Boolean-subtract region groups from a base region; returns the result boundary rings. */
export function subtractRegionRings(base: Region, subs: Region[]): Ring[] {
	const edgeRings: Ring[] = [];
	for (const g of base) edgeRings.push(...g.rings);
	for (const s of subs) for (const g of s) edgeRings.push(...g.rings);

	const edges: Edge[] = [];
	for (const ring of edgeRings) {
		for (let i = 0; i < ring.length; i++) {
			const a = ring[i];
			const b = ring[(i + 1) % ring.length];
			if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-8) continue;
			edges.push({ a, b, ts: [0, 1] });
		}
	}
	if (!edges.length) return [];

	// Split every edge at all intersections with other edges.
	for (let i = 0; i < edges.length; i++) {
		const e1 = edges[i];
		const rx = e1.b[0] - e1.a[0];
		const ry = e1.b[1] - e1.a[1];
		for (let j = i + 1; j < edges.length; j++) {
			const e2 = edges[j];
			const sx = e2.b[0] - e2.a[0];
			const sy = e2.b[1] - e2.a[1];
			const denom = cross(rx, ry, sx, sy);
			if (Math.abs(denom) < 1e-12) continue;
			const qpx = e2.a[0] - e1.a[0];
			const qpy = e2.a[1] - e1.a[1];
			const t = cross(qpx, qpy, sx, sy) / denom;
			const u = cross(qpx, qpy, rx, ry) / denom;
			if (t < -1e-7 || t > 1 + 1e-7 || u < -1e-7 || u > 1 + 1e-7) continue;
			e1.ts.push(Math.max(0, Math.min(1, t)));
			e2.ts.push(Math.max(0, Math.min(1, u)));
		}
	}

	const inRegion = (p: Pt, region: Region) =>
		region.some((g) => pointInRings(p, g.rings, g.fillRule));
	const wanted = (p: Pt) => inRegion(p, base) && !subs.some((region) => inRegion(p, region));

	type Dir = { a: Pt; b: Pt };
	const kept: Dir[] = [];

	for (const e of edges) {
		const ts = [...e.ts].sort((x, y) => x - y);
		const uniq: number[] = [];
		for (const t of ts) {
			if (!uniq.length || t - uniq[uniq.length - 1] > 1e-7) uniq.push(t);
		}
		const dx = e.b[0] - e.a[0];
		const dy = e.b[1] - e.a[1];
		const len = Math.hypot(dx, dy);
		if (len < 1e-8) continue;
		const nx = -dy / len;
		const ny = dx / len;
		for (let k = 0; k + 1 < uniq.length; k++) {
			const ta = uniq[k];
			const tb = uniq[k + 1];
			if (tb - ta < 1e-8) continue;
			const a: Pt = [e.a[0] + dx * ta, e.a[1] + dy * ta];
			const b: Pt = [e.a[0] + dx * tb, e.a[1] + dy * tb];
			const mx = (a[0] + b[0]) / 2;
			const my = (a[1] + b[1]) / 2;
			const off = Math.min(1e-4, len * (tb - ta) * 0.1);
			const leftSide = wanted([mx + nx * off, my + ny * off]);
			const rightSide = wanted([mx - nx * off, my - ny * off]);
			if (leftSide === rightSide) continue;
			if (leftSide) kept.push({ a, b });
			else kept.push({ a: b, b: a });
		}
	}

	if (!kept.length) return [];

	const pkey = (p: Pt) => `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)}`;
	const byStart = new Map<string, number[]>();
	kept.forEach((seg, i) => {
		const k = pkey(seg.a);
		const list = byStart.get(k);
		if (list) list.push(i);
		else byStart.set(k, [i]);
	});

	const used = new Array<boolean>(kept.length).fill(false);
	const rings: Ring[] = [];

	for (let start = 0; start < kept.length; start++) {
		if (used[start]) continue;
		const ring: Pt[] = [];
		let cur = start;
		let closed = false;
		for (let guard = 0; guard <= kept.length; guard++) {
			if (used[cur]) break;
			used[cur] = true;
			const seg = kept[cur];
			ring.push(seg.a);
			const endKey = pkey(seg.b);
			if (ring.length > 1 && endKey === pkey(ring[0])) {
				closed = true;
				break;
			}
			const cands = (byStart.get(endKey) ?? []).filter((j) => !used[j]);
			if (!cands.length) break;
			let next = cands[0];
			if (cands.length > 1) {
				const rev = Math.atan2(-(seg.b[1] - seg.a[1]), -(seg.b[0] - seg.a[0]));
				let best = Infinity;
				for (const j of cands) {
					const c = kept[j];
					const ang = Math.atan2(c.b[1] - c.a[1], c.b[0] - c.a[0]);
					const d = (rev - ang + Math.PI * 2) % (Math.PI * 2);
					if (d < best) {
						best = d;
						next = j;
					}
				}
			}
			cur = next;
		}
		if (closed) {
			const r = cleanRing(ring);
			if (r.length >= 3) rings.push(r);
		}
	}

	return rings;
}

/** Boolean-subtract the given path regions from a base path; returns path data. */
export function subtractDs(baseD: string, subDs: string[]): string {
	const baseRings = ringsOfD(baseD);
	if (!baseRings.length) return '';
	const subGroups = subDs.map(ringsOfD).filter((r) => r.length);
	if (!subGroups.length) return baseD;
	return ringsToD(
		subtractRegionRings(
			[{ rings: baseRings }],
			subGroups.map((rings) => [{ rings }])
		)
	);
}

export type FuseResult =
	| { ok: true; segs: Seg[]; map: Map<number, number>; keep: number }
	| { ok: false; reason: 'too-few-points' | 'different-subpaths' };

/** Merge selected vertices of a parsed path into one vertex at `center`.
 *  The earliest selected vertex survives; the other selected vertices and their
 *  incoming segments are removed so the path actually loses the duplicate points. */
export function fusePathPoints(segs: Seg[], selected: number[], center: Pt): FuseResult {
	const picked = [...new Set(selected)]
		.filter((i) => Number.isInteger(i) && i >= 0 && i < segs.length && !!segs[i].p)
		.sort((a, b) => a - b);
	if (picked.length < 2) return { ok: false, reason: 'too-few-points' };

	const subOf = (i: number) => {
		let start = -1;
		for (let k = 0; k <= i; k++) if (segs[k].c === 'M') start = k;
		return start;
	};
	const sub = subOf(picked[0]);
	if (picked.some((i) => subOf(i) !== sub)) return { ok: false, reason: 'different-subpaths' };

	const subPoints = segs.filter((g, i) => !!g.p && subOf(i) === sub).length;
	if (subPoints - (picked.length - 1) < 2) return { ok: false, reason: 'too-few-points' };

	const keep = picked[0];
	const drop = new Set(picked.slice(1));
	const out: Seg[] = [];
	const map = new Map<number, number>();
	segs.forEach((g, oldIdx) => {
		if (drop.has(oldIdx)) return;
		const seg = oldIdx === keep ? { ...g, p: [center[0], center[1]] } : { ...g };
		if (seg.p) map.set(oldIdx, out.length);
		out.push(seg);
	});
	return { ok: true, segs: out, map, keep };
}

/** Delete the segment at `idx` from a parsed path.
 *  Returns the new segments and a mapping from old point indices to new ones,
 *  or null when the path has no drawn segments left. */
export function deleteSegment(
	segs: Seg[],
	idx: number
): { segs: Seg[]; map: Map<number, number> } | null {
	if (idx < 0 || idx >= segs.length) return null;
	if (segs[idx].c === 'M') return null;

	type Item = { seg: Seg; src: number };
	type Sub = {
		mIdx: number;
		drawn: { seg: Seg; idx: number }[];
		zIdx: number | null;
	};
	const subs: Sub[] = [];
	let cur: Sub | null = null;
	segs.forEach((g, i) => {
		if (g.c === 'M') {
			cur = { mIdx: i, drawn: [], zIdx: null };
			subs.push(cur);
		} else if (g.c === 'Z') {
			if (cur) cur.zIdx = i;
		} else if (cur) cur.drawn.push({ seg: g, idx: i });
	});

	const out: Item[] = [];
	const emitAll = (list: { seg: Seg; idx: number }[]) => {
		for (const d of list) out.push({ seg: d.seg, src: d.idx });
	};

	for (const sub of subs) {
		const isTarget = sub.mIdx === idx || idx === sub.zIdx || sub.drawn.some((d) => d.idx === idx);
		if (!isTarget) {
			if (!sub.drawn.length) continue;
			out.push({ seg: segs[sub.mIdx], src: sub.mIdx });
			emitAll(sub.drawn);
			if (sub.zIdx != null) out.push({ seg: { c: 'Z' }, src: -1 });
			continue;
		}

		const closed = sub.zIdx != null;
		const verts = [
			{ p: segs[sub.mIdx].p!, src: sub.mIdx },
			...sub.drawn.map((d) => ({ p: d.seg.p!, src: d.idx }))
		];
		const nDrawn = sub.drawn.length;
		let e: number;
		if (idx === sub.zIdx) e = nDrawn;
		else e = sub.drawn.findIndex((d) => d.idx === idx);

		if (closed && verts.length >= 2) {
			// Removing one edge from a cycle opens it into a single chain that
			// starts at the vertex after the removed edge.
			const nEdges = nDrawn + 1;
			const nVerts = verts.length;
			const s = (e + 1) % nVerts;
			out.push({ seg: { c: 'M', p: verts[s].p }, src: verts[s].src });
			for (let step = 1; step < nEdges; step++) {
				const ei = (e + step) % nEdges;
				const end = verts[(s + step) % nVerts];
				if (ei < nDrawn) {
					out.push({ seg: sub.drawn[ei].seg, src: end.src });
				} else {
					// The old closing edge becomes an ordinary line segment.
					out.push({ seg: { c: 'L', p: end.p }, src: end.src });
				}
			}
		} else if (!closed) {
			// Splitting an open chain leaves the two surviving chains.
			if (e >= 1) {
				out.push({ seg: { c: 'M', p: verts[0].p }, src: verts[0].src });
				for (let k = 0; k < e; k++) out.push({ seg: sub.drawn[k].seg, src: verts[k + 1].src });
			}
			if (e + 1 < nDrawn) {
				out.push({ seg: { c: 'M', p: verts[e + 1].p }, src: verts[e + 1].src });
				for (let k = e + 1; k < nDrawn; k++)
					out.push({ seg: sub.drawn[k].seg, src: verts[k + 1].src });
			}
		}
	}

	if (!out.length) return null;
	const map = new Map<number, number>();
	const result = out.map((it, i) => {
		if (it.seg.c !== 'Z' && it.src >= 0) map.set(it.src, i);
		return it.seg;
	});
	return { segs: result, map };
}
