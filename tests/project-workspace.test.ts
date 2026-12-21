import assert from 'node:assert/strict';
import test from 'node:test';
import { ProjectWorkspace, rebasePendingEdits } from '../src/lib/core/project-workspace.svelte';
import type { Editor } from '../src/lib/core/editor.svelte';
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

test('a rejected save is rebuilt from the current icons after deleting the bad icon', async () => {
	const storage = new Map<string, string>();
	const requests: Record<string, unknown>[] = [];
	const snapshot = {
		project: { id: 'project', name: 'Project' },
		revision: '1',
		icons: [icon('a')],
		iconRevisions: { a: 1 }
	};
	storage.set(
		'kata:project:user:project',
		JSON.stringify({ base: snapshot, icons: [icon('a', 'Invalid edit')], pending: null })
	);
	const editor = {
		icons: [icon('a', 'Invalid edit')],
		syncStatus: 'synced',
		syncError: '',
		interactionActive: false,
		loadCollection(icons: Icon[]) {
			this.icons = icons;
		},
		setActivities() {},
		applyProjectIcons(icons: Icon[]) {
			this.icons = icons;
		},
		msg() {}
	} as unknown as Editor;
	const originalFetch = globalThis.fetch;
	const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
	const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
	const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
	Object.defineProperty(globalThis, 'localStorage', {
		configurable: true,
		value: {
			getItem: (key: string) => storage.get(key) ?? null,
			setItem: (key: string, value: string) => storage.set(key, value)
		}
	});
	Object.defineProperty(globalThis, 'document', {
		configurable: true,
		value: { hidden: false, addEventListener() {}, removeEventListener() {} }
	});
	Object.defineProperty(globalThis, 'window', {
		configurable: true,
		value: { addEventListener() {}, removeEventListener() {} }
	});
	globalThis.fetch = async (_url, init) => {
		requests.push(JSON.parse(String(init?.body)));
		if (requests.length === 1)
			return new Response(JSON.stringify({ error: 'Invalid icon dimensions.' }), { status: 400 });
		return new Response(JSON.stringify({ ...snapshot, icons: [], revision: '2', conflicts: [] }), {
			status: 200
		});
	};
	const workspace = new ProjectWorkspace(editor, snapshot, 'user');
	try {
		await workspace.flush();
		const cached = JSON.parse(storage.get('kata:project:user:project')!);
		assert.equal(cached.pending, null);

		editor.icons = [];
		await workspace.flush();
		assert.deepEqual(requests[1].changes, [{ iconId: 'a', expectedRevision: 1, data: null }]);
	} finally {
		workspace.stop();
		globalThis.fetch = originalFetch;
		for (const [key, descriptor] of [
			['localStorage', originalLocalStorage],
			['document', originalDocument],
			['window', originalWindow]
		] as const) {
			if (descriptor) Object.defineProperty(globalThis, key, descriptor);
			else Reflect.deleteProperty(globalThis, key);
		}
	}
});
