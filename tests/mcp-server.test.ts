import assert from 'node:assert/strict';
import test from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpServer } from '../src/lib/server/mcp/server';
import type { McpIconStore, ProjectStoreData } from '../src/lib/core/mcp-types';

function memoryStore(id: string): McpIconStore {
	const data: ProjectStoreData = {
		project: { id, name: id },
		icons: [
			{ id: 'icon', name: 'Icon', variants: [{ id: 'regular', name: 'Regular', shapes: [] }] }
		],
		revision: '1',
		iconRevisions: { icon: 1 }
	};
	return {
		endpoint: `/api/projects/${id}`,
		load: async () => structuredClone(data),
		update: async (fn) => ({ result: fn(data.icons), data: structuredClone(data) })
	};
}
async function connected(store: McpIconStore) {
	const server = createMcpServer(store);
	const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
	await server.connect(serverTransport);
	const client = new Client({ name: 'test', version: '1.0.0' });
	await client.connect(clientTransport);
	return {
		client,
		close: async () => {
			await client.close();
			await server.close();
		}
	};
}

test('hosted exports return code and reject filesystem arguments', async () => {
	const connection = await connected(memoryStore('project-a'));
	try {
		const tools = (await connection.client.listTools()).tools;
		for (const name of ['export_icon', 'export_sprite'])
			assert.ok(
				!Object.hasOwn(tools.find((t) => t.name === name)!.inputSchema.properties!, 'outputPath')
			);
		const exported = await connection.client.callTool({
			name: 'export_icon',
			arguments: { icon: 'icon' }
		});
		assert.equal(exported.isError, undefined);
		assert.ok(
			JSON.parse((exported.content as { type: string; text: string }[])[0].text).content.includes(
				'<svg'
			)
		);
		const denied = await connection.client.callTool({
			name: 'export_icon',
			arguments: { icon: 'icon', outputPath: '/tmp/must-not-write.svg' }
		});
		assert.equal(denied.isError, true);
		assert.match(
			(denied.content as { type: string; text: string }[])[0].text,
			/outputPath is not supported/
		);
	} finally {
		await connection.close();
	}
});

test('local stdio exports retain their explicit file-write capability', async () => {
	let wrote = false;
	const store = memoryStore('local-project');
	store.writeExport = async (path, content) => {
		assert.equal(path, 'icon.svg');
		assert.ok(content.includes('<svg'));
		wrote = true;
		return '/workspace/icon.svg';
	};
	const connection = await connected(store);
	try {
		assert.ok(
			Object.hasOwn(
				(await connection.client.listTools()).tools.find((t) => t.name === 'export_icon')!
					.inputSchema.properties!,
				'outputPath'
			)
		);
		const result = await connection.client.callTool({
			name: 'export_icon',
			arguments: { icon: 'icon', outputPath: 'icon.svg' }
		});
		assert.equal(result.isError, undefined);
		assert.equal(wrote, true);
	} finally {
		await connection.close();
	}
});

test('MCP factories keep each project in its own store', async () => {
	const a = await connected(memoryStore('project-a')),
		b = await connected(memoryStore('project-b'));
	try {
		await a.client.callTool({ name: 'update_icon', arguments: { icon: 'icon', name: 'Edited A' } });
		const get = async (client: Client) =>
			JSON.parse(
				(
					(await client.callTool({ name: 'list_icons', arguments: {} })).content as {
						type: string;
						text: string;
					}[]
				)[0].text
			);
		assert.equal((await get(a.client)).project.id, 'project-a');
		assert.equal((await get(a.client)).icons[0].name, 'Edited A');
		assert.equal((await get(b.client)).project.id, 'project-b');
		assert.equal((await get(b.client)).icons[0].name, 'Icon');
	} finally {
		await a.close();
		await b.close();
	}
});

test('MCP grouping and ungrouping retain editable layer ids', async () => {
	const connection = await connected(memoryStore('groups'));
	const call = async (name: string, args: Record<string, unknown>) => {
		const response = await connection.client.callTool({
			name,
			arguments: { icon: 'icon', ...args }
		});
		assert.equal(response.isError, undefined);
		return JSON.parse((response.content as { text: string }[])[0].text);
	};
	try {
		await call('set_shapes', {
			shapes: [
				{ id: 'a', type: 'rect', x: 2, y: 2, w: 10, h: 10 },
				{ id: 'b', type: 'rect', x: 5, y: 5, w: 10, h: 10 }
			]
		});
		const grouped = await call('group_shapes', { shapeIds: ['a', 'b'], name: 'Editable group' });
		assert.equal(grouped.icon.variants[0].shapes[0].type, 'group');
		assert.deepEqual(
			grouped.icon.variants[0].shapes[0].children.map((s: { id: string }) => s.id),
			['a', 'b']
		);
		const result = await call('ungroup_shape', { shapeId: grouped.groupId });
		assert.deepEqual(
			result.icon.variants[0].shapes.map((s: { id: string }) => s.id),
			['a', 'b']
		);
	} finally {
		await connection.close();
	}
});
