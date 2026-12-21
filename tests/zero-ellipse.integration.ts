// Uses disposable fixtures and removes them in finally. App and script must use the same migrated DB.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
if (!process.env.KATA_TEST_DATABASE_URL || !process.env.KATA_TEST_BASE_URL)
	throw Error('Set KATA_TEST_DATABASE_URL and KATA_TEST_BASE_URL');
process.env.DATABASE_URL = process.env.KATA_TEST_DATABASE_URL;
const { db, sqlClient } = await import('../src/lib/server/db');
const { user } = await import('../src/lib/server/db/schema');
const { createProject, createKey } = await import('../src/lib/server/projects');
const { eq } = await import('drizzle-orm');
const owner = randomUUID(),
	client = new Client({ name: 'zero-ellipse-integration', version: '1.0.0' });
try {
	await db
		.insert(user)
		.values({
			id: owner,
			name: 'Disposable dot test',
			email: `${owner}@example.test`,
			emailVerified: true
		});
	const project = await createProject(owner, 'Disposable dot test');
	const key = await createKey(project.id, owner, 'Test');
	const endpoint = new URL(`/api/projects/${project.id}`, process.env.KATA_TEST_BASE_URL);
	const headers = { Authorization: `Bearer ${key.secret}`, 'Content-Type': 'application/json' };
	const icon = (id: string, shapes: unknown[]) => ({
		id,
		name: id,
		size: 24,
		variants: [{ id: `${id}-v`, name: 'Regular', shapes }]
	});
	const dots = Array.from({ length: 6 }, (_, i) => ({
		id: `dot-${i}`,
		type: 'ellipse',
		x: 8 + i,
		y: 12,
		w: 0,
		h: 0,
		sw: 2,
		fill: 'currentColor',
		stroke: 'currentColor'
	}));
	const icons = [
		icon('archive', [{ type: 'line', x1: 9, y1: 13, x2: 15, y2: 13 }]),
		icon('image', [{ type: 'ellipse', x: 7, y: 7, w: 2, h: 2 }]),
		icon('opacity', dots)
	];
	const operation = {
		operationId: randomUUID(),
		changes: icons.map((data) => ({ iconId: data.id, expectedRevision: null, data }))
	};
	for (let attempt = 0; attempt < 2; attempt++) {
		const response = await fetch(endpoint, {
			method: 'PUT',
			headers,
			body: JSON.stringify(operation)
		});
		assert.equal(response.status, 200);
		const saved = await response.json();
		assert.equal(saved.icons.length, 3);
		assert.equal(
			saved.icons
				.find((i: { id: string }) => i.id === 'opacity')
				.variants[0].shapes.filter((s: { w: number; h: number }) => s.w === 0 && s.h === 0).length,
			6
		);
	}
	const loaded = await (await fetch(endpoint, { headers })).json();
	assert.equal(
		loaded.icons.find((i: { id: string }) => i.id === 'opacity').variants[0].shapes[0].w,
		0
	);
	await client.connect(
		new StreamableHTTPClientTransport(
			new URL(`/api/mcp/${project.id}`, process.env.KATA_TEST_BASE_URL),
			{ requestInit: { headers } }
		)
	);
	const created = await client.callTool({
		name: 'create_icon',
		arguments: { name: 'MCP dot', shapes: [{ type: 'ellipse', x: 12, y: 12, w: 0, h: 0, sw: 2 }] }
	});
	assert.equal(created.isError, undefined);
	const payload = JSON.parse((created.content as { text: string }[])[0].text);
	assert.equal(payload.icon.variants[0].shapes[0].w, 0);
	assert.equal(payload.icon.variants[0].shapes[0].h, 0);
	console.log(
		'Passed: mixed batch saves six zero-size dots unchanged, retries are idempotent, API reads retain zero dimensions, and MCP creates stroke-sized dots.'
	);
} finally {
	await client.close();
	await db.delete(user).where(eq(user.id, owner));
	await sqlClient.end();
}
