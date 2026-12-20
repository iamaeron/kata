import assert from 'node:assert/strict';
import test from 'node:test';
import { mk, ST, pd, shapeParts, scaledBy } from '../src/lib/core/geometry';
import { validateIcons } from '../src/lib/core/authoring';
import type { Shape } from '../src/lib/core/types';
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
