import assert from 'node:assert/strict';
import test from 'node:test';
import { ProjectIconStore, readProjectConfig, type ProjectStoreConfig } from '../mcp/project-store';
import { buildMcpConfig, type McpClient } from '../src/lib/core/mcp-config';
import type { Icon } from '../src/lib/core/types';
const key = `kata_${'a'.repeat(43)}`;
const config: ProjectStoreConfig = {
	apiUrl: 'https://kata.example.test',
	projectId: 'project-a',
	key
};
const icon = (id: string, name = id): Icon => ({
	id,
	name,
	variants: [{ id: `${id}-regular`, name: 'Regular', shapes: [] }]
});
const snapshot = (icons: Icon[], revision = '1') => ({
	project: { id: 'project-a', name: 'Project A' },
	revision,
	icons,
	iconRevisions: Object.fromEntries(icons.map((i) => [i.id, 1]))
});
const response = (data: unknown, status = 200) => Response.json(data, { status });
const mocked = (fn: (url: string, init: RequestInit) => Promise<Response> | Response) =>
	((input: URL | RequestInfo, init: RequestInit = {}) =>
		Promise.resolve(fn(String(input), init))) as typeof fetch;

test('MCP requires explicit project credentials and never falls back to SQLite', () => {
	assert.throws(() => readProjectConfig({ KATA_ICONS_DB: '/tmp/old.db' }), /KATA_PROJECT_KEY/);
	assert.deepEqual(
		readProjectConfig({
			KATA_API_URL: 'http://localhost:5173',
			KATA_PROJECT_ID: 'project-a',
			KATA_PROJECT_KEY: key
		}),
		{ ...config, apiUrl: 'http://localhost:5173' }
	);
	assert.throws(
		() =>
			readProjectConfig({
				KATA_API_URL: 'http://remote.example.test',
				KATA_PROJECT_ID: 'project-a',
				KATA_PROJECT_KEY: key
			}),
		/HTTPS/
	);
	assert.throws(
		() =>
			readProjectConfig({
				KATA_API_URL: 'https://user:password@kata.example.test',
				KATA_PROJECT_ID: 'project-a',
				KATA_PROJECT_KEY: key
			}),
		/only the app origin/
	);
	assert.throws(
		() =>
			readProjectConfig({
				KATA_API_URL: config.apiUrl,
				KATA_PROJECT_ID: '../other-project',
				KATA_PROJECT_KEY: key
			}),
		/KATA_PROJECT_ID is invalid/
	);
});

test('reads are bound to one authenticated endpoint and cannot follow redirects', async () => {
	const store = new ProjectIconStore(
		config,
		mocked((url, init) => {
			assert.equal(url, 'https://kata.example.test/api/projects/project-a');
			assert.equal(new Headers(init.headers).get('Authorization'), `Bearer ${key}`);
			assert.equal(init.redirect, 'error');
			return response(snapshot([]));
		})
	);
	assert.equal((await store.load()).project.id, 'project-a');
	const wrong = new ProjectIconStore(
		config,
		mocked(() => response({ ...snapshot([]), project: { id: 'project-b', name: 'Other' } }))
	);
	await assert.rejects(wrong.load(), /invalid project response/);
});

test('writes send only changed icons with their expected revisions', async () => {
	let put = 0;
	const store = new ProjectIconStore(
		config,
		mocked((_url, init) => {
			if (init.method === 'GET') return response(snapshot([icon('a'), icon('b')]));
			put++;
			const body = JSON.parse(init.body as string);
			assert.equal(body.changes.length, 1);
			assert.equal(body.changes[0].iconId, 'a');
			assert.equal(body.changes[0].expectedRevision, 1);
			assert.equal(body.changes[0].data.name, 'Edited');
			assert.equal('icons' in body, false);
			assert.equal('order' in body, false);
			return response({
				...snapshot([icon('a', 'Edited'), icon('b'), icon('remote')], '2'),
				conflicts: []
			});
		})
	);
	const saved = await store.update((icons) => {
		icons[0].name = 'Edited';
		return icons[0];
	});
	assert.equal(saved.result.name, 'Edited');
	assert.equal(saved.data.icons.length, 3);
	assert.equal(put, 1);
});

test('an uncertain save retries the same operation without rerunning the mutation', async () => {
	const bodies: string[] = [];
	let callbacks = 0;
	const store = new ProjectIconStore(
		config,
		mocked((_url, init) => {
			if (init.method === 'GET') return response(snapshot([]));
			bodies.push(init.body as string);
			if (bodies.length === 1) throw new TypeError('lost response');
			return response({ ...snapshot([icon('a')], '2'), conflicts: [] });
		})
	);
	await store.update((icons) => {
		callbacks++;
		icons.push(icon('a'));
		return icons[0];
	});
	assert.equal(callbacks, 1);
	assert.equal(bodies.length, 2);
	assert.equal(bodies[0], bodies[1]);
});

test('pending save survives an unconfirmed response until the next read', async () => {
	const bodies: string[] = [];
	const store = new ProjectIconStore(
		config,
		mocked((_url, init) => {
			if (init.method === 'GET') return response(snapshot(bodies.length ? [icon('a')] : []));
			bodies.push(init.body as string);
			if (bodies.length < 3) throw new TypeError('network down');
			return response({ ...snapshot([icon('a')], '2'), conflicts: [] });
		})
	);
	await assert.rejects(
		store.update((icons) => icons.push(icon('a'))),
		/could not be confirmed/
	);
	assert.equal((await store.load()).icons.length, 1);
	assert.equal(new Set(bodies).size, 1, 'all retries use the same operation and payload');
});

test('concurrent edits are reported without returning a stale success result', async () => {
	const store = new ProjectIconStore(
		config,
		mocked((_url, init) =>
			init.method === 'GET'
				? response(snapshot([icon('a')]))
				: response({
						...snapshot([icon('a', 'Browser edit'), icon('copy', 'AI edit (conflict copy)')], '3'),
						conflicts: ['copy']
					})
		)
	);
	await assert.rejects(
		store.update((icons) => {
			icons[0].name = 'AI edit';
			return icons[0];
		}),
		(e) =>
			e instanceof Error &&
			e.message.includes('Conflict icon IDs: copy') &&
			e.message.includes('Do not repeat') &&
			!e.message.includes(key)
	);
});

test('revoked and wrong-project keys cannot run a mutation', async () => {
	for (const status of [401, 403, 404]) {
		let ran = false;
		let requests = 0;
		const store = new ProjectIconStore(
			config,
			mocked(() => {
				requests++;
				return response({ error: key }, status);
			})
		);
		await assert.rejects(
			store.update(() => {
				ran = true;
			}),
			(e) => e instanceof Error && !e.message.includes(key)
		);
		assert.equal(ran, false);
		assert.equal(requests, 1);
	}
});

test('MCP tools may delete the last icon without seeding a replacement', async () => {
	const store = new ProjectIconStore(
		config,
		mocked((_url, init) => {
			if (init.method === 'GET') return response(snapshot([icon('a')]));
			assert.deepEqual(JSON.parse(init.body as string).changes, [
				{ iconId: 'a', expectedRevision: 1, data: null }
			]);
			return response({ ...snapshot([], '2'), conflicts: [] });
		})
	);
	assert.deepEqual((await store.update((icons) => icons.splice(0, 1))).data.icons, []);
});

test('remote client configs use a project URL and bearer header without local commands', () => {
	for (const client of ['opencode-v1', 'opencode-v2', 'standard'] satisfies McpClient[]) {
		const raw = JSON.parse(
			buildMcpConfig({
				client,
				origin: config.apiUrl,
				projectId: config.projectId,
				key: 'YOUR_PROJECT_ACCESS_KEY'
			})
		);
		const server = Object.values(
			client === 'standard' ? raw.mcpServers : client === 'opencode-v2' ? raw.mcp.servers : raw.mcp
		)[0] as any;
		assert.equal(server.url, 'https://kata.example.test/api/mcp/project-a');
		assert.equal(server.headers.Authorization, 'Bearer YOUR_PROJECT_ACCESS_KEY');
		assert.equal('command' in server, false);
		assert.equal('env' in server, false);
		assert.equal('environment' in server, false);
		assert.ok(!server.url.includes('YOUR_PROJECT_ACCESS_KEY'));
		if (client !== 'standard') {
			assert.equal(server.type, 'remote');
			assert.equal(server.oauth, false);
		}
	}
	const toml = buildMcpConfig({
		client: 'codex',
		origin: config.apiUrl,
		projectId: config.projectId,
		key: 'YOUR_PROJECT_ACCESS_KEY'
	});
	assert.ok(toml.includes('[mcp_servers."kata-project-a"]'));
	assert.ok(toml.includes('url = "https://kata.example.test/api/mcp/project-a"'));
	assert.ok(toml.includes('http_headers = { Authorization = "Bearer YOUR_PROJECT_ACCESS_KEY" }'));
	assert.ok(!toml.includes('command ='));
});
