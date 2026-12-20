import assert from 'node:assert/strict';
import test from 'node:test';
import { groupLayers, ungroupLayer } from '../src/lib/core/grouping';
import { mk, ST, el, pd, moved, scaledBy, shapeParts } from '../src/lib/core/geometry';
import { validateIcons } from '../src/lib/core/authoring';
const fill = { ...ST(), fill: 'currentColor', stroke: 'none' };
const shapes = () => [
	mk('rect', { name: 'Base', x: 2, y: 2, w: 20, h: 20 }, fill),
	mk('rect', { name: 'Cut 1', x: 8, y: 0, w: 3, h: 12 }, fill),
	mk('rect', { name: 'Cut 2', x: 10, y: 8, w: 12, h: 3 }, fill)
];
test('groups preserve child ids, paint order and appearance, and ungroup losslessly', () => {
	const source = shapes(),
		{ group, shapes: output } = groupLayers(source, [source[1].id, source[2].id]);
	assert.deepEqual(output, [source[0], group]);
	assert.equal(
		el(group),
		source
			.slice(1)
			.map((s) => el(s))
			.join('')
	);
	assert.deepEqual(ungroupLayer(output, group.id).shapes, source);
	assert.ok(shapeParts(group, 'hit').every((p) => p.attrs['data-id'] === group.id));
});
test('overlapping grouped cutters are a union, not an XOR hole', () => {
	const source = shapes(),
		group = groupLayers(
			source.slice(1),
			source.slice(1).map((s) => s.id)
		).group;
	const subtraction = { ...mk('subtract', {}, fill), children: [source[0], group] };
	const separate = { ...subtraction, children: source };
	assert.equal(pd(subtraction), pd(separate));
	assert.ok(pd(subtraction));
});
test('groups can be subtract bases and survive nesting, transforms and validation', () => {
	const source = shapes(),
		group = groupLayers(
			source.slice(0, 2),
			source.slice(0, 2).map((s) => s.id)
		).group;
	const sub = { ...mk('subtract', {}, fill), children: [group, source[2]] };
	assert.ok(shapeParts(sub).length);
	assert.ok(pd(sub));
	const saved = validateIcons([
		{ id: 'i', name: 'test', variants: [{ id: 'v', name: 'Regular', shapes: [sub] }] }
	])[0].variants[0].shapes[0];
	assert.deepEqual(
		saved.children![0].children!.map((s) => s.id),
		group.children!.map((s) => s.id)
	);
	assert.ok(pd(moved(sub, 2, 3)));
	assert.ok(pd(scaledBy(sub, 0.5)));
});
test('rejects grouping mixed levels or fewer than two layers', () => {
	const source = shapes();
	assert.throws(() => groupLayers(source, [source[0].id]));
	assert.throws(() => groupLayers(source, [source[0].id, 'missing']));
});
