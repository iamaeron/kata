import type { Region, Pt } from './boolean';
import type { Shape } from './types';

/** Trim an ellipse centerline far enough from cutters for true round stroke caps. */
export function roundCappedEllipse(base: Shape, cutters: Region[], width: number): string {
	const rx = base.w! / 2,
		ry = base.h! / 2,
		cx = base.x! + rx,
		cy = base.y! + ry;
	const phi = ((base.rot ?? 0) * Math.PI) / 180,
		cos = Math.cos(phi),
		sin = Math.sin(phi),
		tau = Math.PI * 2;
	const point = (t: number): Pt => {
		const x = rx * Math.cos(t),
			y = ry * Math.sin(t);
		return [cx + cos * x - sin * y, cy + sin * x + cos * y];
	};
	const inside = (p: Pt, rings: Pt[][]) => {
		let hit = false;
		for (const ring of rings)
			for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
				const a = ring[i],
					b = ring[j];
				if (
					a[1] > p[1] !== b[1] > p[1] &&
					p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]
				)
					hit = !hit;
			}
		return hit;
	};
	const clearance = width / 2;
	const visible = (t: number) => {
		const p = point(t);
		for (const region of cutters)
			for (const group of region) {
				if (inside(p, group.rings)) return false;
				for (const ring of group.rings)
					for (let i = 0; i < ring.length; i++) {
						const a = ring[i],
							b = ring[(i + 1) % ring.length],
							dx = b[0] - a[0],
							dy = b[1] - a[1],
							len = dx * dx + dy * dy;
						const u = len
							? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len))
							: 0;
						if (Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy) < clearance - 1e-9)
							return false;
					}
			}
		return true;
	};
	const count = Math.min(
		16384,
		Math.max(720, Math.ceil((tau * Math.max(rx, ry)) / Math.max(0.005, width / 16)))
	);
	const transitions: number[] = [];
	let previous = visible(0);
	for (let i = 1; i <= count; i++) {
		const t = (tau * i) / count,
			next = visible(t);
		if (next !== previous) {
			let lo = (tau * (i - 1)) / count,
				hi = t;
			for (let j = 0; j < 32; j++) {
				const mid = (lo + hi) / 2;
				if (visible(mid) === previous) lo = mid;
				else hi = mid;
			}
			transitions.push((lo + hi) / 2);
		}
		previous = next;
	}
	const fmt = (p: Pt) => p.map((n) => +n.toFixed(7)).join(' ');
	const arc = (from: number, to: number) => {
		const parts = [`M ${fmt(point(from))}`];
		const n = Math.max(1, Math.ceil((to - from) / Math.PI));
		for (let i = 1; i <= n; i++)
			parts.push(`A ${rx} ${ry} ${base.rot ?? 0} 0 1 ${fmt(point(from + ((to - from) * i) / n))}`);
		return parts.join(' ');
	};
	if (!transitions.length) return visible(0) ? arc(0, tau) + ' Z' : '';
	const output: string[] = [];
	for (let i = 0; i < transitions.length; i++) {
		const from = transitions[i],
			to = i + 1 < transitions.length ? transitions[i + 1] : transitions[0] + tau;
		if (visible((from + to) / 2)) output.push(arc(from, to));
	}
	return output.join(' ');
}
