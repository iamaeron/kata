import assert from 'node:assert/strict';
import test from 'node:test';
import { mk, ST, shapeParts, parseD } from '../src/lib/core/geometry';
import {
	ringsOfD,
	strokeRegionGroups,
	subtractRegionRings,
	type Pt,
	type Ring
} from '../src/lib/core/boolean';
import type { Shape } from '../src/lib/core/types';

const contains = (rings: Ring[], [x, y]: Pt) =>
	rings.reduce(
		(inside, ring) =>
			ring.reduce((value, p, i) => {
				const q = ring[(i + 1) % ring.length];
				return p[1] > y !== q[1] > y && x < ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0]
					? !value
					: value;
			}, inside),
		false
	);

// Actual settings gear geometry: its 0.75-radius inward corners are tighter
// than the 2px stroke and produce overlapping offset loops at all six notches.
const gear = (): Shape => ({
	...mk('subtract', {}, ST()),
	fill: 'currentColor',
	fr: 'evenodd',
	children: [
		mk(
			'path',
			{
				d: 'M 10.06 2.91 L 13.93 2.91 L 15.28 6.31 L 18.91 5.78 L 20.84 9.12 L 18.55 12 L 20.84 14.87 L 18.91 18.23 L 15.28 17.69 L 13.93 21.11 L 10.06 21.11 L 8.72 17.69 L 5.07 18.23 L 3.18 14.87 L 5.45 12 L 3.18 9.12 L 5.07 5.78 L 8.7 6.31 L 8.7 6.31 Z',
				rad: Object.fromEntries(
					Array.from({ length: 19 }, (_, i) => [i, i % 3 === 2 || i === 18 ? 0.75 : 1.23])
				),
				smooth: 0.55
			},
			{ ...ST(), fill: 'currentColor' }
		),
		mk('ellipse', { x: 9, y: 9, w: 6, h: 6 }, { ...ST(), fill: 'currentColor' })
	]
});

test('filled gear notches stay solid where tight stroke offsets overlap', () => {
	for (const fill of ['currentColor', 'none']) {
		const s = gear();
		s.fill = s.children![0].fill = fill;
		const children = JSON.stringify(s.children);
		const parts = shapeParts(s);
		assert.equal(parts.length, 1);
		const rings = ringsOfD(String(parts[0].attrs.d));
		for (let i = 0; i < 6; i++) {
			const angle = (i * Math.PI) / 3;
			assert.ok(
				contains(rings, [12 + 7.8 * Math.cos(angle), 12 + 7.8 * Math.sin(angle)]),
				`Pinhole at notch ${i}, fill ${fill}`
			);
		}
		assert.equal(contains(rings, [12, 12]), false, 'Intentional center hole must remain');
		assert.equal(contains(rings, [0, 0]), false);
		assert.equal(JSON.stringify(s.children), children);
	}
});

test('closed strokes retain their center hole in either path direction', () => {
	const points: Pt[] = [
		[0, 0],
		[8, 0],
		[8, 8],
		[0, 8]
	];
	for (const pts of [points, [...points].reverse()]) {
		const rings = subtractRegionRings(strokeRegionGroups({ pts, closed: true }, 2), []);
		assert.equal(contains(rings, [4, 4]), false);
		assert.equal(contains(rings, [4, 0.5]), true);
		assert.equal(contains(rings, [4, -0.5]), true);
		assert.equal(contains(rings, [4, -1.5]), false);
	}
});

test('100% smoothing keeps opposite gear notches equally rounded', () => {
	const s = gear();
	s.rx = 1;
	s.children![0].smooth = 1;
	const original = JSON.stringify(s.children);
	const spans = { left: 0, right: 0 };
	let previous: number[] | undefined;
	for (const segment of parseD(String(shapeParts(s)[0].attrs.d))) {
		if (segment.c === 'C' && previous && segment.p) {
			const end = segment.p;
			// The single fillet crossing y=12 rounds each inward-facing notch.
			if ((previous[1] - 12) * (end[1] - 12) < 0) {
				const span = Math.abs(previous[1] - end[1]);
				if (previous[0] < 5 && end[0] < 5) spans.left = Math.max(spans.left, span);
				if (previous[0] > 19 && end[0] > 19) spans.right = Math.max(spans.right, span);
			}
		}
		previous = segment.c === 'Z' ? undefined : segment.p;
	}
	assert.ok(spans.left > 0.9 && spans.right > 0.9, JSON.stringify(spans));
	assert.ok(Math.abs(spans.left - spans.right) < 0.1, JSON.stringify(spans));
	assert.equal(JSON.stringify(s.children), original);
});
