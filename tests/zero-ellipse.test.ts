import assert from 'node:assert/strict';
import test from 'node:test';
import { validateIcons } from '../src/lib/core/authoring';
import { mk, ST, shapeParts, pd, scaledBy } from '../src/lib/core/geometry';
import { ringsOfD } from '../src/lib/core/boolean';

const dot = () =>
	mk(
		'ellipse',
		{ x: 8.002500078231101, y: 16.10529072877291, w: 0, h: 0 },
		{ ...ST(), fill: 'currentColor' }
	);
const icon = () => ({
	id: 'opacity',
	name: 'opacity',
	size: 24,
	variants: [{ id: 'regular', name: 'Regular', shapes: [dot()] }]
});

test('zero-size ellipse dots survive validation, JSON and scaling unchanged', () => {
	const original = icon();
	const [saved] = validateIcons(JSON.parse(JSON.stringify([original])));
	assert.deepEqual(saved.variants[0].shapes[0], original.variants[0].shapes[0]);
	const s = saved.variants[0].shapes[0];
	assert.equal(scaledBy(s, 2).w, 0);
	assert.equal(scaledBy(s, 2).h, 0);
	const parts = shapeParts(s);
	assert.equal(parts[0].tag, 'path');
	assert.match(String(parts[0].attrs.d), /A 1 1 /);
	assert.equal(ringsOfD(String(parts[0].attrs.d)).length, 1);
	const group = { ...mk('group', {}, ST()), children: [s] };
	assert.equal(ringsOfD(pd(group)).length, 1);
});

test('one-axis-zero ellipses have finite capsule strokes and remain editable', () => {
	for (const [w, h] of [
		[0, 2],
		[2, 0]
	]) {
		const s = { ...dot(), w, h },
			before = JSON.stringify(s);
		const parts = shapeParts(s);
		assert.equal(parts[0].tag, 'path');
		assert.ok(!/NaN|Infinity/.test(String(parts[0].attrs.d)));
		assert.equal(ringsOfD(String(parts[0].attrs.d)).length, 1);
		assert.equal(JSON.stringify(s), before);
		const data = icon();
		data.variants[0].shapes = [s];
		assert.equal(validateIcons([data])[0].variants[0].shapes[0].w, w);
	}
});

test('negative ellipse dimensions and zero-size rectangles are still rejected', () => {
	for (const patch of [{ w: -1 }, { h: -1 }, { type: 'rect' }, { w: NaN }, { h: Infinity }]) {
		const data = icon();
		Object.assign(data.variants[0].shapes[0], patch);
		assert.throws(() => validateIcons([data]));
	}
});
