// Use only an isolated, migrated DB and a running Kata instance pointing to it.
// KATA_TEST_DATABASE_URL=... KATA_TEST_BASE_URL=http://127.0.0.1:5186 pnpm exec tsx tests/mcp-http.integration.ts
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

if (!process.env.KATA_TEST_DATABASE_URL || !process.env.KATA_TEST_BASE_URL)
	throw new Error(
		'Set KATA_TEST_DATABASE_URL and KATA_TEST_BASE_URL for an isolated test instance.'
	);
process.env.DATABASE_URL = process.env.KATA_TEST_DATABASE_URL;
const base = new URL(process.env.KATA_TEST_BASE_URL).origin;
const { db, sqlClient } = await import('../src/lib/server/db');
const { user } = await import('../src/lib/server/db/schema');
const { createProject, createKey, revokeKey, deleteProject } =
	await import('../src/lib/server/projects');
const { inArray } = await import('drizzle-orm');
const owners = [randomUUID(), randomUUID()];
const clients: Client[] = [];
const endpoint = (id: string) => `${base}/api/mcp/${id}`;
const post = (url: string, key?: string, extra: Record<string, string> = {}) =>
	fetch(url, {
		method: 'POST',
		headers: {
			Accept: 'application/json, text/event-stream',
			'content-type': 'application/json',
			...(key ? { Authorization: `Bearer ${key}` } : {}),
			...extra
		},
		body: JSON.stringify({ jsonrpc: '2.0', id: 7, method: 'tools/list', params: {} })
	});
async function connect(id: string, key: string) {
	const client = new Client({ name: 'http-integration', version: '1.0.0' });
	clients.push(client);
	const transport = new StreamableHTTPClientTransport(new URL(endpoint(id)), {
		requestInit: { headers: { Authorization: `Bearer ${key}` }, redirect: 'error' }
	});
	await client.connect(transport);
	assert.equal(transport.sessionId, undefined);
	return client;
}
async function invoke(client: Client, name: string, args: Record<string, unknown> = {}) {
	const result = await client.callTool({ name, arguments: args });
	assert.equal(result.isError, undefined);
	const content = result.content as { type: string; text: string }[];
	return JSON.parse(content.find((item) => item.type === 'text')!.text);
}
try {
	await db
		.insert(user)
		.values(
			owners.map((id) => ({
				id,
				name: 'HTTP integration',
				email: `${id}@example.test`,
				emailVerified: true
			}))
		);
	const a = await createProject(owners[0], 'Project A'),
		b = await createProject(owners[1], 'Project B');
	const keyA = await createKey(a.id, owners[0], 'A client'),
		keyB = await createKey(b.id, owners[1], 'B client');
	assert.equal((await post(endpoint(a.id))).status, 401);
	assert.equal((await post(endpoint(b.id), keyA.secret)).status, 403);
	assert.equal(
		(await post(endpoint(a.id), keyA.secret, { Origin: 'https://untrusted.example' })).status,
		403
	);
	const badHost = await new Promise<number | undefined>((resolve, reject) => {
		const send = base.startsWith('https:') ? httpsRequest : httpRequest;
		const req = send(
			endpoint(a.id),
			{
				method: 'POST',
				headers: {
					Host: 'untrusted.example',
					Authorization: `Bearer ${keyA.secret}`,
					Accept: 'application/json, text/event-stream',
					'content-type': 'application/json'
				}
			},
			(res) => {
				res.resume();
				res.on('end', () => resolve(res.statusCode));
			}
		);
		req.on('error', reject);
		req.end(JSON.stringify({ jsonrpc: '2.0', id: 8, method: 'tools/list' }));
	});
	assert.equal(badHost, 403);
	assert.equal(
		(await fetch(endpoint(a.id), { headers: { Authorization: `Bearer ${keyA.secret}` } })).status,
		405
	);
	assert.equal(
		(
			await fetch(endpoint(a.id), {
				method: 'POST',
				headers: {
					Authorization: `Bearer ${keyA.secret}`,
					Accept: 'application/json, text/event-stream',
					'content-type': 'application/json'
				},
				body: ' '.repeat(2_000_001)
			})
		).status,
		413
	);
	const [clientA, clientB] = await Promise.all([
		connect(a.id, keyA.secret),
		connect(b.id, keyB.secret)
	]);
	const tools = (await clientA.listTools()).tools;
	assert.ok(
		!Object.hasOwn(
			tools.find((tool) => tool.name === 'export_icon')!.inputSchema.properties!,
			'outputPath'
		)
	);
	const [created] = await Promise.all([
		invoke(clientA, 'create_icon', { name: 'Only A', shapes: [] }),
		invoke(clientB, 'create_icon', { name: 'Only B', shapes: [] })
	]);
	assert.equal((await invoke(clientA, 'list_icons')).project.id, a.id);
	assert.deepEqual(
		(await invoke(clientA, 'list_icons')).icons.map((icon: { name: string }) => icon.name),
		['Only A']
	);
	assert.deepEqual(
		(await invoke(clientB, 'list_icons')).icons.map((icon: { name: string }) => icon.name),
		['Only B']
	);
	await invoke(clientA, 'update_icon', { icon: created.icon.id, name: 'Updated A' });
	assert.equal(
		(await invoke(clientA, 'get_icon', { icon: created.icon.id })).icon.name,
		'Updated A'
	);
	assert.ok(
		(await invoke(clientA, 'export_icon', { icon: created.icon.id })).content.includes('<svg')
	);
	const denied = await clientA.callTool({
		name: 'export_icon',
		arguments: { icon: created.icon.id, outputPath: '/tmp/should-not-write.svg' }
	});
	assert.equal(denied.isError, true);
	await revokeKey(a.id, owners[0], keyA.id);
	await assert.rejects(
		clientA.callTool({ name: 'list_icons', arguments: {} }),
		(error) => !String(error).includes(keyA.secret)
	);
	assert.equal((await post(endpoint(a.id), keyA.secret)).status, 401);
	assert.equal((await invoke(clientB, 'list_icons')).project.id, b.id);
	await deleteProject(b.id, owners[1]);
	assert.equal((await post(endpoint(b.id), keyB.secret)).status, 401);
	console.log(
		'Passed hosted MCP HTTP integration: authentication, project isolation, edits/exports, host/origin/body checks, no server file writes, revocation and project deletion.'
	);
} finally {
	await Promise.allSettled(clients.map((client) => client.close()));
	await db.delete(user).where(inArray(user.id, owners));
	await sqlClient.end();
}
