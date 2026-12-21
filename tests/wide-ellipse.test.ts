import assert from 'node:assert/strict';
import test from 'node:test';
import { mk, ST, shapeParts, pd } from '../src/lib/core/geometry';
import { ringsOfD } from '../src/lib/core/boolean';

const ellipse = (w = 1, h = 1, sw = 2.2) =>
	mk('ellipse', { x: 17, y: 17, w, h }, { ...ST(), sw, fill: 'currentColor' });

test('wide ellipse strokes paint a solid outer boundary without changing editable geometry', () => {
	for (const [w, h, sw] of [
		[1, 1, 2.2],
		[1, 1, 3],
		[1, 2, 2.2],
		[2, 1, 2.2],
		[0.25, 4, 2],
		[4, 0.25, 2]
	]) {
		const s = ellipse(w, h, sw),
			original = JSON.stringify(s),
			parts = shapeParts(s);
		assert.equal(parts.length, 1);
		assert.equal(parts[0].tag, 'path');
		assert.equal(parts[0].attrs.stroke, 'none');
		assert.equal(parts[0].attrs.fill, 'currentColor');
		const rings = ringsOfD(String(parts[0].attrs.d));
		assert.equal(rings.length, 1, 'No inverted inner contour');
		const x = rings[0].map((p) => p[0]),
			y = rings[0].map((p) => p[1]);
		assert.ok(Math.abs(Math.min(...x) - (s.x! - sw / 2)) < 0.005);
		assert.ok(Math.abs(Math.max(...x) - (s.x! + w + sw / 2)) < 0.005);
		assert.ok(Math.abs(Math.min(...y) - (s.y! - sw / 2)) < 0.005);
		assert.ok(Math.abs(Math.max(...y) - (s.y! + h + sw / 2)) < 0.005);
		assert.equal(JSON.stringify(s), original);
	}
});

test('resizing across stroke collapse keeps normal ellipses native and thick ellipses solid', () => {
	const s = ellipse();
	for (const size of [0.25, 1, 2.2, 3, 8]) {
		s.w = s.h = size;
		assert.equal(shapeParts(s)[0].tag, size <= s.sw ? 'path' : 'ellipse');
	}
});

test('wide strokes preserve independent paint opacity, rotation, and editor hit coverage', () => {
	const s = {
		...ellipse(),
		fill: '#ff0000',
		fillOpacity: 0.4,
		stroke: '#00ff00',
		strokeOpacity: 0.5,
		rot: 37
	};
	const parts = shapeParts(s, 'ed');
	assert.equal(parts.length, 2);
	assert.equal(parts[0].attrs.fill, '#ff0000');
	assert.equal(parts[0].attrs['fill-opacity'], 0.4);
	assert.equal(parts[1].attrs.fill, '#00ff00');
	assert.equal(parts[1].attrs['fill-opacity'], 0.5);
	for (const part of parts) {
		assert.equal(part.attrs['data-id'], s.id);
		assert.match(String(part.attrs.transform), /^rotate\(37 17.5 17.5\)$/);
	}
	const hit = shapeParts(s, 'hit');
	assert.equal(hit.length, 1);
	assert.equal(hit[0].attrs['pointer-events'], 'fill');
});

test('wide ellipse paint in groups and booleans has no artificial center hole', () => {
	for (const [w, h] of [
		[1, 1],
		[1, 2]
	]) {
		const s = { ...ellipse(w, h), rot: 45 };
		const group = { ...mk('group', {}, ST()), children: [s] };
		assert.equal(ringsOfD(pd(group)).length, 1);
	}
});
