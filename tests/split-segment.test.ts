import assert from 'node:assert/strict';
import test from 'node:test';
import { splitSegment, formatSplitPath } from '../src/lib/core/split-segment';
import { parseD } from '../src/lib/core/geometry';
import type { Seg } from '../src/lib/core/types';

test('ellipse arcs can be repeatedly split without changing their outline', () => {
	for (const sweep of [0, 1]) {
		let segments: Seg[] = [
			{ c: 'M', p: [2, 12] },
			{ c: 'A', a: [10, 6, 0, 1, sweep], p: [22, 12] }
		];
		for (let round = 0; round < 6; round++) {
			const next: Seg[] = [segments[0]];
			for (let i = 1; i < segments.length; i++)
				next.push(...splitSegment(segments[i - 1].p!, segments[i])!);
			segments = parseD(formatSplitPath(next));
			for (const s of segments) {
				const [x, y] = s.p!;
				assert.ok(Math.abs(((x - 12) / 10) ** 2 + ((y - 12) / 6) ** 2 - 1) < 1e-8);
			}
		}
		assert.equal(segments.length, 65);
		assert.deepEqual(segments.at(-1)!.p, [22, 12]);
	}
});

test('rotated, large and corrected-radius arcs retain valid arc parameters', () => {
	for (const large of [0, 1])
		for (const sweep of [0, 1]) {
			const halves = splitSegment([0, 0], { c: 'A', a: [2, 1, 35, large, sweep], p: [15, 5] })!;
			assert.equal(halves[0].c, 'A');
			assert.ok(halves[0].a![0] > 2);
			assert.ok(halves.flatMap((s) => [...s.a!, ...s.p!]).every(Number.isFinite));
			assert.deepEqual(halves[1].p, [15, 5]);
			assert.equal(halves[0].a![4], sweep);
		}
});

test('cubic subdivision preserves the original curve', () => {
	const start = [1, 2],
		segment: Seg = { c: 'C', a: [4, 14, 18, -2], p: [23, 12] };
	const halves = splitSegment(start, segment)!;
	const sample = (p: number[], s: Seg, t: number) =>
		[0, 1].map(
			(i) =>
				(1 - t) ** 3 * p[i] +
				3 * (1 - t) ** 2 * t * s.a![i] +
				3 * (1 - t) * t * t * s.a![i + 2] +
				t ** 3 * s.p![i]
		);
	for (let i = 0; i <= 100; i++) {
		const t = i / 100,
			expected = sample(start, segment, t);
		const actual =
			t <= 0.5 ? sample(start, halves[0], t * 2) : sample(halves[0].p!, halves[1], t * 2 - 1);
		assert.ok(actual.every((n, j) => Math.abs(n - expected[j]) < 1e-10));
	}
});
