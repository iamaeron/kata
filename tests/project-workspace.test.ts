import assert from 'node:assert/strict';
import test from 'node:test';
import { rebasePendingEdits } from '../src/lib/core/project-workspace.svelte';
import type { Icon } from '../src/lib/core/types';

const icon = (id: string, name = id): Icon => ({
	id,
	name,
	variants: [{ id: `${id}-regular`, name: 'Regular', shapes: [] }]
});

test('an acknowledged conflict keeps the server original and its conflict copy', () => {
	const sent = [icon('a', 'My edit')];
	const saved = [icon('a', 'Other edit'), icon('copy', 'My edit (conflict copy)')];
	assert.deepEqual(rebasePendingEdits(sent, sent, saved), saved);
});

test('new edits during a save survive alongside remote additions', () => {
	const sent = [icon('a')];
	assert.deepEqual(
		rebasePendingEdits(
			sent,
			[icon('a', 'Still editing'), icon('new')],
			[icon('a'), icon('remote')]
		),
		[icon('a', 'Still editing'), icon('new'), icon('remote')]
	);
});

test('deleting the last icon during a save stays an empty collection', () => {
	assert.deepEqual(rebasePendingEdits([icon('a')], [], [icon('a')]), []);
});

test('remote deletion is respected for an unchanged local icon', () => {
	assert.deepEqual(rebasePendingEdits([icon('a')], [icon('a')], []), []);
});

test('reordering during a save preserves the local order and remote additions', () => {
	assert.deepEqual(
		rebasePendingEdits(
			[icon('a'), icon('b')],
			[icon('b'), icon('a')],
			[icon('a'), icon('b'), icon('remote')]
		),
		[icon('b'), icon('a'), icon('remote')]
	);
});
