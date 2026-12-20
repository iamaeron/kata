import assert from 'node:assert/strict';
import test from 'node:test';
import { rebaseHistorySnapshot } from '../src/lib/core/sync-history';
import type { Icon } from '../src/lib/core/types';
const icon = (id: string, name = id): Icon => ({
	id,
	name,
	variants: [{ id: 'v-' + id, name: 'Regular', shapes: [] }]
});
const rebase = (history: Icon[], before: Icon[], after: Icon[]) =>
	JSON.parse(rebaseHistorySnapshot(JSON.stringify(history), before, after)) as Icon[];
test('undoing a local edit cannot delete an icon added by MCP', () => {
	const old = icon('width', 'Before'),
		current = icon('width', 'After'),
		sprite = icon('sprite');
	assert.deepEqual(rebase([old], [current], [current, sprite]), [old, sprite]);
});
test('undo and redo cannot overwrite remote edits or resurrect remote deletions', () => {
	const history = [icon('a', 'Old'), icon('b', 'Before'), icon('deleted')],
		before = [icon('a', 'Local'), icon('b', 'After'), icon('deleted')],
		after = [icon('a', 'Remote'), icon('b', 'After')];
	assert.deepEqual(rebase(history, before, after), [icon('a', 'Remote'), icon('b', 'Before')]);
});
test('save acknowledgements with different object-key order preserve local undo', () => {
	const current = icon('a', 'After'),
		reordered = { variants: current.variants, name: current.name, id: current.id };
	assert.deepEqual(rebase([icon('a', 'Before')], [current], [reordered]), [icon('a', 'Before')]);
});
test('remote deletions stay deleted in history that predates the last local edit', () => {
	assert.deepEqual(rebase([icon('a'), icon('b', 'Old')], [icon('a'), icon('b')], [icon('a')]), [
		icon('a')
	]);
});

test('server-added defaults do not erase local undo after autosave', () => {
	const current = icon('a', 'After');
	current.variants[0].shapes = [
		{
			id: 'r',
			type: 'rect',
			x: 1,
			y: 1,
			w: 10,
			h: 10,
			fill: 'none',
			stroke: 'currentColor',
			sw: 2,
			cap: 'round',
			fr: 'nonzero'
		}
	];
	const saved = structuredClone(current);
	saved.size = 24;
	saved.variants[0].shapes[0].fillOpacity = 1;
	saved.variants[0].shapes[0].strokeOpacity = 1;
	assert.deepEqual(rebase([icon('a', 'Before')], [current], [saved]), [icon('a', 'Before')]);
});
