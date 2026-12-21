import type { Shape } from './types';
type Point = [number, number];
const fmt = (p: Point) => p.map((n) => +n.toFixed(6)).join(' ');

/** Filled outer stroke boundary when the stroke consumes the ellipse's interior. */
export function wideEllipseStrokeD(s: Shape): string | null {
	if (s.type !== 'ellipse' || s.stroke === 'none' || s.sw <= 0 || s.sw < Math.min(s.w!, s.h!))
		return null;
	const a = s.w! / 2,
		b = s.h! / 2,
		half = s.sw / 2;
	const cx = s.x! + a,
		cy = s.y! + b;
	if (Math.abs(a - b) < 1e-10) {
		const r = a + half;
		return `M ${fmt([cx - r, cy])} A ${r} ${r} 0 1 0 ${fmt([cx + r, cy])} A ${r} ${r} 0 1 0 ${fmt([cx - r, cy])} Z`;
	}
	if (a === 0) {
		return `M ${fmt([cx - half, s.y!])} L ${fmt([cx - half, s.y! + s.h!])} A ${half} ${half} 0 0 0 ${fmt([cx + half, s.y! + s.h!])} L ${fmt([cx + half, s.y!])} A ${half} ${half} 0 0 0 ${fmt([cx - half, s.y!])} Z`;
	}
	if (b === 0) {
		return `M ${fmt([s.x!, cy - half])} L ${fmt([s.x! + s.w!, cy - half])} A ${half} ${half} 0 0 1 ${fmt([s.x! + s.w!, cy + half])} L ${fmt([s.x!, cy + half])} A ${half} ${half} 0 0 1 ${fmt([s.x!, cy - half])} Z`;
	}
	// An oval's outer parallel curve is not another ellipse. Offset along its
	// normals, then adaptively fit cubics so wide/flat ovals keep their shape.
	const at = (t: number): { point: Point; tangent: Point } => {
		const cos = Math.cos(t),
			sin = Math.sin(t);
		const speed = Math.hypot(a * sin, b * cos);
		const factor = 1 + (half * a * b) / speed ** 3;
		return {
			point: [cx + a * cos + (half * b * cos) / speed, cy + b * sin + (half * a * sin) / speed],
			tangent: [-a * sin * factor, b * cos * factor]
		};
	};
	const out = [`M ${fmt(at(0).point)}`];
	const segment = (start: number, end: number, depth = 0) => {
		const p = at(start),
			q = at(end),
			dt = (end - start) / 3;
		const c1 = p.point.map((n, i) => n + p.tangent[i] * dt) as Point;
		const c2 = q.point.map((n, i) => n - q.tangent[i] * dt) as Point;
		const error = Math.max(
			...[0.25, 0.5, 0.75].map((u) => {
				const v = 1 - u,
					exact = at(start + (end - start) * u).point;
				return Math.hypot(
					...exact.map(
						(n, i) =>
							n -
							(v ** 3 * p.point[i] +
								3 * v * v * u * c1[i] +
								3 * v * u * u * c2[i] +
								u ** 3 * q.point[i])
					)
				);
			})
		);
		if (error > 0.0001 && depth < 12) {
			const middle = (start + end) / 2;
			segment(start, middle, depth + 1);
			segment(middle, end, depth + 1);
		} else out.push(`C ${fmt(c1)} ${fmt(c2)} ${fmt(q.point)}`);
	};
	for (let i = 0; i < 4; i++) segment((i * Math.PI) / 2, ((i + 1) * Math.PI) / 2);
	return out.join(' ') + ' Z';
}
