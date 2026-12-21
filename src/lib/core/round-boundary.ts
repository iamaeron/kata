import type { Ring, Pt } from './boolean';
const cross = (a: Pt, b: Pt) => a[0] * b[1] - a[1] * b[0];
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const dot = (a: Pt, b: Pt) => a[0] * b[0] + a[1] * b[1];
const fmt = (p: Pt) => p.map((n) => +n.toFixed(5)).join(' ');
type Fillet = {
	from: Pt;
	to: Pt;
	start: number;
	end: number;
	r: number;
	center: Pt;
	sweep: number;
};
/** Fillet real boundary corners across curve tessellation vertices, rather than clamping to a single sample edge. */
export function roundBoundary(rings: Ring[], radius: number, smoothing = 0): string {
	return rings
		.map((ring) => {
			const n = ring.length,
				edges = ring.map((p, i) => Math.hypot(...sub(ring[(i + 1) % n], p))),
				dist = [0];
			edges.forEach((l) => dist.push(dist.at(-1)! + l));
			const total = dist[n];
			if (n < 3 || !total) return '';
			const dirs = ring.map((p, i) => sub(ring[(i + 1) % n], p).map((v) => v / edges[i]) as Pt);
			// Four-degree ellipse samples are already smooth; only round actual changes of direction.
			const sharp = ring
				.map((_, i) => i)
				.filter(
					(i) =>
						Math.abs(
							Math.atan2(cross(dirs[(i + n - 1) % n], dirs[i]), dot(dirs[(i + n - 1) % n], dirs[i]))
						) > 0.15
				);
			const fillets: Fillet[] = [];
			for (let k = 0; k < sharp.length; k++) {
				const i = sharp[k],
					position = dist[i];
				const previous = sharp[(k + sharp.length - 1) % sharp.length],
					next = sharp[(k + 1) % sharp.length];
				const before = ((position - dist[previous] + total) % total || total) / 2,
					after = ((dist[next] - position + total) % total || total) / 2;
				const sign = Math.sign(cross(dirs[(i + n - 1) % n], dirs[i]));
				type Edge = { p: Pt; d: Pt; length: number; t: number };
				const incoming: Edge[] = [],
					outgoing: Edge[] = [];
				let walked = 0;
				for (let step = 1; step < n && walked < before; step++) {
					const j = (i - step + n) % n;
					walked += edges[j];
					incoming.push({ p: ring[j], d: dirs[j], length: edges[j], t: -walked });
				}
				walked = 0;
				for (let step = 0; step < n && walked < after; step++) {
					const j = (i + step) % n;
					outgoing.push({ p: ring[j], d: dirs[j], length: edges[j], t: walked });
					walked += edges[j];
				}
				function fit(r: number): Fillet | undefined {
					let best: Fillet | undefined,
						budget = Infinity;
					for (const a of incoming)
						for (const b of outgoing) {
							const den = cross(a.d, b.d);
							if (Math.abs(den) < 1e-8) continue;
							const pa: Pt = [a.p[0] - a.d[1] * sign * r, a.p[1] + a.d[0] * sign * r],
								pb: Pt = [b.p[0] - b.d[1] * sign * r, b.p[1] + b.d[0] * sign * r];
							const t = cross(sub(pb, pa), b.d) / den,
								center: Pt = [pa[0] + a.d[0] * t, pa[1] + a.d[1] * t];
							const u = dot(sub(center, a.p), a.d),
								v = dot(sub(center, b.p), b.d);
							if (u < -1e-7 || u > a.length + 1e-7 || v < -1e-7 || v > b.length + 1e-7) continue;
							const start = a.t + u,
								end = b.t + v;
							if (start > 1e-7 || end < -1e-7 || -start > before + 1e-7 || end > after + 1e-7)
								continue;
							if (end - start >= budget) continue;
							budget = end - start;
							best = {
								from: [a.p[0] + a.d[0] * u, a.p[1] + a.d[1] * u],
								to: [b.p[0] + b.d[0] * v, b.p[1] + b.d[1] * v],
								center,
								r,
								start: position + start,
								end: position + end,
								sweep: sign > 0 ? 1 : 0
							};
						}
					return best;
				}
				let candidate = fit(radius);
				if (!candidate) {
					let low = 0,
						high = radius;
					for (let step = 0; step < 24; step++) {
						const r = (low + high) / 2,
							f = fit(r);
						if (f) {
							low = r;
							candidate = f;
						} else high = r;
					}
				}
				if (candidate && candidate.r > 1e-5) fillets.push(candidate);
			}
			if (!fillets.length) return ring.map((p, i) => `${i ? 'L' : 'M'} ${fmt(p)}`).join(' ') + ' Z';
			const out = [`M ${fmt(fillets[0].to)}`];
			for (let k = 0; k < fillets.length; k++) {
				const current = fillets[k],
					next = fillets[(k + 1) % fillets.length];
				// Only the last corner crosses the ring seam. Adjacent fillets can
				// overlap by fitting tolerance; treating that as a wrap walks the
				// entire outline again and cancels filled areas under even-odd fill.
				const end = Math.max(current.end, next.start + (k === fillets.length - 1 ? total : 0));
				for (let lap = -1; lap <= 2; lap++)
					for (let i = 0; i < n; i++) {
						const t = dist[i] + lap * total;
						if (t > current.end + 1e-7 && t < end - 1e-7) out.push(`L ${fmt(ring[i])}`);
					}
				out.push(`L ${fmt(next.from)}`);
				if (smoothing <= 0) out.push(`A ${next.r} ${next.r} 0 0 ${next.sweep} ${fmt(next.to)}`);
				else {
					const a = sub(next.from, next.center),
						b = sub(next.to, next.center);
					let angle = Math.atan2(cross(a, b), dot(a, b));
					if (next.sweep && angle < 0) angle += 2 * Math.PI;
					if (!next.sweep && angle > 0) angle -= 2 * Math.PI;
					const h =
						(4 / 3) * Math.tan(angle / 4) * (1 + Math.max(0, Math.min(1, smoothing)) * 0.25);
					const c1: Pt = [next.from[0] - a[1] * h, next.from[1] + a[0] * h],
						c2: Pt = [next.to[0] + b[1] * h, next.to[1] - b[0] * h];
					out.push(`C ${fmt(c1)} ${fmt(c2)} ${fmt(next.to)}`);
				}
			}
			return out.join(' ') + ' Z';
		})
		.join(' ');
}
