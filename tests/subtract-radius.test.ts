import assert from 'node:assert/strict';
import test from 'node:test';
import { mk, ST, pd, shapeParts, scaledBy } from '../src/lib/core/geometry';
import { validateIcons } from '../src/lib/core/authoring';
import type { Shape } from '../src/lib/core/types';
import { ringsOfD, type Ring } from '../src/lib/core/boolean';
import { roundBoundary } from '../src/lib/core/round-boundary';
const fixture = (): Shape => ({
	...mk('subtract', {}, ST()),
	fill: 'currentColor',
	stroke: 'none',
	children: [
		mk('rect', { x: 2, y: 2, w: 20, h: 20 }, { ...ST(), fill: 'currentColor', stroke: 'none' }),
		mk('rect', { x: 12, y: 8, w: 12, h: 8 }, { ...ST(), fill: 'currentColor', stroke: 'none' })
	]
});
test('subtract radius rounds cut edges without changing editable children', () => {
	const s = fixture(),
		original = JSON.stringify(s.children),
		sharp = pd(s);
	s.rx = 2;
	s.smooth = 0;
	const rounded = pd(s);
	assert.notEqual(rounded, sharp);
	assert.match(rounded, / A /);
	assert.equal(JSON.stringify(s.children), original);
	assert.equal(shapeParts(s)[0].attrs.d, rounded);
	s.rx = 0;
	assert.equal(pd(s), sharp);
});
test('subtract radius survives validation and uniform scaling', () => {
	const s = fixture();
	s.rx = 1.5;
	s.smooth = 0.3;
	const [icon] = validateIcons([
		{ id: 'i', name: 'test', variants: [{ id: 'v', name: 'Regular', shapes: [s] }] }
	]);
	const saved = icon.variants[0].shapes[0];
	assert.equal(saved.rx, 1.5);
	assert.equal(saved.smooth, 0.3);
	assert.equal(pd(saved), pd(s));
	assert.equal(scaledBy(saved, 2).rx, 3);
});
test('holes, nested subtracts and smoothing retain rounded boundaries', () => {
	const s = fixture();
	s.children![1] = mk(
		'rect',
		{ x: 8, y: 8, w: 8, h: 8 },
		{ ...ST(), fill: 'currentColor', stroke: 'none' }
	);
	s.rx = 1;
	s.smooth = 0;
	assert.equal((pd(s).match(/Z/g) || []).length, 2);
	assert.match(pd(s), / A /);
	const circular = pd(s);
	s.smooth = 0.8;
	assert.notEqual(pd(s), circular);
	assert.match(pd(s), / C /);
	const outer = {
		...fixture(),
		children: [
			s,
			mk('rect', { x: 18, y: 18, w: 6, h: 6 }, { ...ST(), fill: 'currentColor', stroke: 'none' })
		],
		rx: 1
	};
	assert.ok(pd(outer));
	assert.ok(shapeParts(outer).length);
});

test('ellipse cut ends round across tessellation samples instead of stopping at tiny radii', () => {
	const s: Shape = {
		...mk('subtract', {}, ST()),
		fill: 'none',
		stroke: 'currentColor',
		smooth: 0,
		rx: 0.25,
		children: [
			mk('ellipse', { x: 3, y: 3, w: 18, h: 18 }, ST()),
			mk('rect', { x: 12, y: 2.1, w: 9, h: 9.92 }, { ...ST(), fill: 'currentColor', cap: 'butt' })
		]
	};
	const radii = (d: string) => [...d.matchAll(/A ([\d.e+-]+) /g)].map((m) => +m[1]);
	const small = shapeParts(s)
		.map((p) => String(p.attrs.d))
		.join(' ');
	s.rx = 1;
	const large = shapeParts(s)
		.map((p) => String(p.attrs.d))
		.join(' ');
	assert.ok(Math.max(...radii(large)) > 0.7, large);
	assert.ok(Math.max(...radii(large)) > Math.max(...radii(small)) * 2);
	assert.notEqual(large, small);
	s.rx = 35;
	const capped = shapeParts(s)
		.map((p) => String(p.attrs.d))
		.join(' ');
	assert.ok(Math.max(...radii(capped)) > 0.7, capped);
	assert.ok(!/NaN|Infinity/.test(capped));
});

test('half-stroke radius produces actual round caps and exact ellipse arcs', () => {
	const s: Shape = {
		...fixture(),
		fill: 'none',
		stroke: 'currentColor',
		rx: 1,
		smooth: 0,
		children: [
			mk('ellipse', { x: 3, y: 3, w: 18, h: 18 }, ST()),
			mk('rect', { x: 12, y: 2.1, w: 9, h: 9.92 }, { ...ST(), fill: 'currentColor', cap: 'butt' })
		]
	};
	const part = shapeParts(s)[0];
	assert.equal(part.attrs['stroke-linecap'], 'round');
	assert.equal(part.attrs['stroke-width'], 2);
	assert.match(String(part.attrs.d), /A 9 9 /);
	assert.equal(part.attrs.fill, 'none');
	s.rx = 0.5;
	assert.equal(shapeParts(s)[0].attrs['stroke-linecap'], undefined);
});
test('moving the target cutter leaves the uncut ellipse visible across grid and fractional positions', () => {
	const base = mk('ellipse', { x: 3, y: 3, w: 18, h: 18 }, ST());
	for (const x of [9, 10.1, 11, 11.99, 12, 12.01, 13, 14, 15])
		for (const y of [-1, 0, 2.1, 3, 5, 7, 9, 11, 12.01]) {
			const s: Shape = {
				...fixture(),
				fill: 'none',
				stroke: 'currentColor',
				rx: 1,
				smooth: 0,
				children: [
					base,
					mk('rect', { x, y, w: 9, h: 9.92 }, { ...ST(), fill: 'currentColor', cap: 'butt' })
				]
			};
			const parts = shapeParts(s);
			assert.equal(parts.length, 1, `${x},${y}`);
			assert.match(String(parts[0].attrs.d), /A 9 9/);
			assert.ok(!/NaN|Infinity/.test(String(parts[0].attrs.d)));
		}
});

// The Filled pen has both fill and stroke, rounded path vertices, and a stroked
// open-path cutter. Its tessellated corners meet at the fillet fitting tolerance.
const filledPen = (): Shape => ({
	...mk('subtract', {}, ST()),
	fill: 'currentColor',
	fr: 'evenodd',
	rx: 1,
	children: [
		mk(
			'path',
			{ d: 'M 3 21 L 9 20 L 22 7 L 17 2 L 4 15 Z', rad: { 2: 5, 3: 5 } },
			{ ...ST(), fill: 'currentColor' }
		),
		mk('path', { d: 'M 11 6 L 18 13' }, ST())
	]
});
const area = (ring: Ring) =>
	Math.abs(
		ring.reduce((sum, p, i) => {
			const q = ring[(i + 1) % ring.length];
			return sum + p[0] * q[1] - q[0] * p[1];
		}, 0) / 2
	);

test('touching fillets trace the filled pen boundaries once instead of wrapping an extra lap', () => {
	const s = filledPen();
	s.rx = 0;
	const rings = ringsOfD(pd(s));
	assert.equal(rings.length, 2);
	for (const radius of [0.25, 0.5, 1, 2, 4])
		for (const smoothing of [0, 0.6, 1]) {
			const rounded = ringsOfD(roundBoundary(rings, radius, smoothing));
			assert.equal(rounded.length, 2);
			for (let i = 0; i < rings.length; i++) {
				assert.ok(
					area(rounded[i]) <= area(rings[i]) * 1.01,
					`Repeated boundary at radius ${radius}, smoothing ${smoothing}`
				);
				assert.ok(
					area(rounded[i]) >= area(rings[i]) * 0.7,
					`Lost pen region at radius ${radius}, smoothing ${smoothing}`
				);
			}
		}
});

test('matching opaque fill and stroke round as one silhouette without pen seams', () => {
	const s = filledPen(),
		children = JSON.stringify(s.children);
	for (const radius of [0, 0.5, 1, 2, 4]) {
		s.rx = radius;
		const parts = shapeParts(s);
		assert.equal(parts.length, 1);
		assert.equal(parts[0].attrs.d, pd(s));
		assert.equal(parts[0].attrs.fill, 'currentColor');
		assert.equal(parts[0].attrs['fill-rule'], 'evenodd');
	}
	assert.equal(JSON.stringify(s.children), children);
});

test('different colors and translucent fill/stroke retain separate paint semantics', () => {
	for (const style of [
		{ stroke: '#ff0000' },
		{ fillOpacity: 0.5 },
		{ strokeOpacity: 0.5 },
		{ fillOpacity: 0.5, strokeOpacity: 0.5 }
	]) {
		const s = { ...filledPen(), ...style },
			parts = shapeParts(s);
		assert.equal(parts.length, 2);
		assert.equal(parts[0].attrs.fill, s.fill);
		assert.equal(parts[1].attrs.fill, s.stroke);
		assert.equal(parts[0].attrs['fill-opacity'] ?? 1, s.fillOpacity ?? 1);
		assert.equal(parts[1].attrs['fill-opacity'] ?? 1, s.strokeOpacity ?? 1);
	}
});
