import type { Seg } from './types';

/** Split at half the curve parameter, preserving the original curve. */
export function splitSegment(start: number[], segment: Seg): [Seg, Seg] | null {
	const end = segment.p;
	if (!end) return null;
	const avg = (p: number[], q: number[]) => p.map((n, i) => (n + q[i]) / 2);
	if (segment.c === 'L') return [{ c: 'L', p: avg(start, end) }, segment];
	if (segment.c === 'C') {
		const a = segment.a!;
		const p = avg(start, a.slice(0, 2)),
			q = avg(a.slice(0, 2), a.slice(2)),
			r = avg(a.slice(2), end);
		const u = avg(p, q),
			v = avg(q, r),
			midpoint = avg(u, v);
		return [
			{ c: 'C', a: [...p, ...u], p: midpoint },
			{ c: 'C', a: [...v, ...r], p: [...end] }
		];
	}
	if (segment.c !== 'A') return null;
	let [rx, ry, degrees, large, sweep] = segment.a!;
	rx = Math.abs(rx);
	ry = Math.abs(ry);
	if (!rx || !ry)
		return [
			{ c: 'L', p: avg(start, end) },
			{ c: 'L', p: [...end] }
		];
	if (start[0] === end[0] && start[1] === end[1]) return null;
	const phi = (degrees * Math.PI) / 180,
		cos = Math.cos(phi),
		sin = Math.sin(phi);
	const dx = (start[0] - end[0]) / 2,
		dy = (start[1] - end[1]) / 2;
	const x = cos * dx + sin * dy,
		y = -sin * dx + cos * dy;
	const correction = Math.sqrt((x * x) / (rx * rx) + (y * y) / (ry * ry));
	if (correction > 1) {
		rx *= correction;
		ry *= correction;
	}
	const denominator = rx * rx * y * y + ry * ry * x * x;
	const factor =
		(large === sweep ? -1 : 1) *
		Math.sqrt(Math.max(0, (rx * rx * ry * ry - denominator) / denominator));
	const cx = (factor * rx * y) / ry,
		cy = (-factor * ry * x) / rx;
	const from = Math.atan2((y - cy) / ry, (x - cx) / rx);
	const to = Math.atan2((-y - cy) / ry, (-x - cx) / rx);
	let delta = to - from;
	if (sweep && delta < 0) delta += 2 * Math.PI;
	if (!sweep && delta > 0) delta -= 2 * Math.PI;
	const angle = from + delta / 2;
	const mx = cx + rx * Math.cos(angle),
		my = cy + ry * Math.sin(angle);
	const midpoint = [
		cos * mx - sin * my + (start[0] + end[0]) / 2,
		sin * mx + cos * my + (start[1] + end[1]) / 2
	];
	const arc = [rx, ry, degrees, 0, sweep];
	return [
		{ c: 'A', a: [...arc], p: midpoint },
		{ c: 'A', a: [...arc], p: [...end] }
	];
}

/** Keep inserted curve coordinates precise instead of snapping them to the editor grid. */
export const formatSplitPath = (segments: Seg[]) =>
	segments
		.map((s) => {
			const numbers = [...(s.a ?? []), ...(s.p ?? [])].map((n) => +n.toFixed(10));
			return s.c === 'Z' ? 'Z' : `${s.c} ${numbers.join(' ')}`;
		})
		.join(' ');
