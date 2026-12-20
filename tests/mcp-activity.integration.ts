// Uses disposable owners/projects only, and removes them in finally. The app must use the same migrated database.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
if (!process.env.KATA_TEST_DATABASE_URL || !process.env.KATA_TEST_BASE_URL)
	throw Error('Set KATA_TEST_DATABASE_URL and KATA_TEST_BASE_URL');
process.env.DATABASE_URL = process.env.KATA_TEST_DATABASE_URL;
const { db, sqlClient } = await import('../src/lib/server/db');
const { user, mcpActivities } = await import('../src/lib/server/db/schema');
const { createProject, createKey, readProject, startMcpActivity, finishMcpActivity } =
	await import('../src/lib/server/projects');
const { projectMcpStore } = await import('../src/lib/server/mcp/project-store');
const { eq } = await import('drizzle-orm');
const owner = randomUUID(),
	client = new Client({ name: 'activity-integration', version: '1.0.0' });
try {
	await db.insert(user).values({
		id: owner,
		name: 'Disposable activity test',
		email: `${owner}@example.test`,
		emailVerified: true
	});
	const a = await createProject(owner, 'Disposable activity A'),
		b = await createProject(owner, 'Disposable activity B');
	const key = await createKey(a.id, owner, 'Activity test');
	const actor = { keyId: key.id };
	const started = await startMcpActivity(a.id, actor, { kind: 'create', name: 'Pending icon' });
	const revision = await readProject(a.id, actor, true);
	assert.ok(revision.activity.some((entry) => entry.id === started && !entry.finishedAt));
	await assert.rejects(() => readProject(b.id, actor, true));
	await finishMcpActivity(a.id, actor, started, { failed: true });
	assert.ok(
		(await readProject(a.id, actor, true)).activity.some(
			(entry) => entry.id === started && entry.failed && entry.finishedAt
		)
	);
	const store = projectMcpStore(a.id, key.id);
	await assert.rejects(() =>
		store.update(
			() => {
				throw Error('Deliberate test failure');
			},
			{ kind: 'create', name: 'Failed icon' }
		)
	);
	assert.ok(
		(await readProject(a.id, actor, true)).activity.some(
			(entry) => entry.name === 'Failed icon' && entry.failed
		)
	);
	await client.connect(
		new StreamableHTTPClientTransport(new URL(`/api/mcp/${a.id}`, process.env.KATA_TEST_BASE_URL), {
			requestInit: { headers: { Authorization: `Bearer ${key.secret}` } }
		})
	);
	const call = async (name: string, args: Record<string, unknown>) => {
		const response = await client.callTool({ name, arguments: args });
		assert.equal(response.isError, undefined);
		return JSON.parse((response.content as { text: string }[])[0].text);
	};
	const created = await call('create_icon', {
		name: 'Activity icon',
		shapes: [{ type: 'rect', x: 4, y: 4, w: 16, h: 16 }]
	});
	const completed = (await readProject(a.id, actor, true)).activity.find(
		(entry) => entry.kind === 'create' && entry.iconId === created.iconId
	);
	assert.ok(completed?.finishedAt && !completed.failed);
	const firstRevision = await readProject(a.id, actor);
	if (!('iconRevisions' in firstRevision)) throw Error('Snapshot missing');
	const second = await call('create_icon', { name: 'Second activity icon', shapes: [] });
	const afterSecond = await readProject(a.id, actor);
	if (!('iconRevisions' in afterSecond)) throw Error('Snapshot missing');
	assert.equal(
		afterSecond.iconRevisions[created.iconId],
		firstRevision.iconRevisions[created.iconId],
		'Creating another icon must not rewrite existing icons'
	);
	assert.ok(
		afterSecond.activity.some(
			(entry) => entry.kind === 'create' && entry.iconId === second.iconId && entry.finishedAt
		)
	);

	await call('update_icon', { icon: created.iconId, name: 'Updated activity icon' });
	assert.ok(
		(await readProject(a.id, actor, true)).activity.some(
			(entry) => entry.kind === 'update' && entry.iconId === created.iconId && entry.finishedAt
		)
	);
	await db
		.update(mcpActivities)
		.set({ startedAt: new Date(Date.now() - 180000), finishedAt: null, status: 'running' })
		.where(eq(mcpActivities.id, started));
	assert.ok(!(await readProject(a.id, actor, true)).activity.some((entry) => entry.id === started));
	console.log(
		'Passed: persisted running/completed/failed MCP activity, HTTP create/update, project isolation, and abandoned-operation expiry.'
	);
} finally {
	await client.close();
	await db.delete(user).where(eq(user.id, owner));
	await sqlClient.end();
}
