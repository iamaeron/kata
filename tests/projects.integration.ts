// Run only against an isolated, migrated PostgreSQL database:
// KATA_TEST_DATABASE_URL=postgres://... pnpm exec tsx tests/projects.integration.ts
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

if (!process.env.KATA_TEST_DATABASE_URL)
	throw new Error('Set KATA_TEST_DATABASE_URL to an isolated migrated test database.');
process.env.DATABASE_URL = process.env.KATA_TEST_DATABASE_URL;
const { db, sqlClient } = await import('../src/lib/server/db/index');
const {
	user,
	projects,
	icons,
	projectKeys,
	iconSnapshots,
	projectEvents,
	projectOperations,
	importOperations
} = await import('../src/lib/server/db/schema');
const service = await import('../src/lib/server/projects');
const { seed } = await import('../src/lib/core/seed');
const { inArray, eq } = await import('drizzle-orm');
const owners = [randomUUID(), randomUUID()];
const op = () => randomUUID();
const rejectsStatus = (status: number) => (e: unknown) =>
	(e as { status: number }).status === status;
try {
	await db.insert(user).values(
		owners.map((id) => ({
			id,
			name: 'Integration test',
			email: `${id}@example.test`,
			emailVerified: true
		}))
	);
	const [a] = await service.listProjects(owners[0]);
	const [b] = await service.listProjects(owners[1]);
	assert.equal((await service.listProjects(owners[0])).length, 1, 'default project is idempotent');
	await assert.rejects(service.readProject(a.id, { userId: owners[1] }), rejectsStatus(404));
	const icon = seed()[0];
	const create = {
		operationId: op(),
		changes: [{ iconId: icon.id, expectedRevision: null, data: icon }]
	};
	const first = await service.saveChanges(a.id, { userId: owners[0] }, create);
	assert.equal(first.icons.length, 1);
	const retry = await service.saveChanges(a.id, { userId: owners[0] }, create);
	assert.equal(retry.revision, first.revision, 'retry does not increment revision');
	const change = (name: string) => ({
		operationId: op(),
		changes: [{ iconId: icon.id, expectedRevision: 1, data: { ...icon, name } }]
	});
	const results = await Promise.all([
		service.saveChanges(a.id, { userId: owners[0] }, change('Browser edit')),
		service.saveChanges(a.id, { userId: owners[0] }, change('AI edit'))
	]);
	assert.equal(
		results.filter((r) => r.conflicts.length).length,
		1,
		'concurrent writes preserve one conflict copy'
	);
	const both = await service.readProject(a.id, { userId: owners[0] });
	assert.ok('icons' in both);
	assert.equal(both.icons.length, 2);
	assert.ok(both.icons.some((i) => i.name.includes('conflict copy')));
	const staleDelete = await service.saveChanges(
		a.id,
		{ userId: owners[0] },
		{ operationId: op(), changes: [{ iconId: icon.id, expectedRevision: 1, data: null }] }
	);
	assert.equal(staleDelete.icons.length, 2, 'stale deletion preserves newer edit');
	const deletion = await service.saveChanges(
		a.id,
		{ userId: owners[0] },
		{
			operationId: op(),
			changes: [
				{ iconId: icon.id, expectedRevision: staleDelete.iconRevisions[icon.id], data: null }
			]
		}
	);
	assert.equal(deletion.icons.length, 1);
	const resurrection = await service.saveChanges(
		a.id,
		{ userId: owners[0] },
		{ ...create, operationId: op() }
	);
	assert.equal(resurrection.icons.length, 2);
	assert.ok(
		!resurrection.icons.some((i) => i.id === icon.id),
		'stale writes never resurrect deleted ID'
	);
	const imported = { operationId: op(), name: 'Imported icons', icons: [icon] };
	const destination = await service.importIcons(owners[0], imported);
	assert.deepEqual(
		await service.importIcons(owners[0], imported),
		destination,
		'new project import retry is idempotent'
	);
	await assert.rejects(
		service.importIcons(owners[1], { ...imported, projectId: a.id }),
		rejectsStatus(404)
	);
	const importedState = await service.readProject(destination.projectId, { userId: owners[0] });
	assert.ok(
		'icons' in importedState && importedState.icons[0].id !== icon.id,
		'imports use fresh IDs'
	);
	const key = await service.createKey(a.id, owners[0], 'Test AI');
	const event = {
		request: new Request('http://localhost', { headers: { authorization: `Bearer ${key.secret}` } })
	} as Parameters<typeof service.principal>[0];
	const actor = await service.principal(event);
	await service.readProject(a.id, actor);
	await assert.rejects(service.readProject(b.id, actor), rejectsStatus(403));
	await assert.rejects(service.keysFor(a.id, owners[1]), rejectsStatus(404));
	await assert.rejects(service.createKey(a.id, owners[1], 'Foreign key'), rejectsStatus(404));
	await assert.rejects(service.revokeKey(a.id, owners[1], key.id), rejectsStatus(404));
	await assert.rejects(
		service.revokeKey(b.id, owners[1], key.id),
		rejectsStatus(404),
		'key revocation is scoped to its project'
	);
	await service.readProject(a.id, await service.principal(event));
	const expired = await service.createKey(a.id, owners[0], 'Expired key');
	await db
		.update(projectKeys)
		.set({ expiresAt: new Date(Date.now() - 1000) })
		.where(eq(projectKeys.id, expired.id));
	const expiredEvent = {
		request: new Request('http://localhost', {
			headers: { authorization: `Bearer ${expired.secret}` }
		})
	} as Parameters<typeof service.principal>[0];
	await assert.rejects(
		service.principal(expiredEvent),
		rejectsStatus(401),
		'expired project keys are rejected'
	);
	assert.ok(!(await service.keysFor(a.id, owners[0])).some((k) => 'hash' in k || 'secret' in k));
	await service.revokeKey(a.id, owners[0], key.id);
	await assert.rejects(service.principal(event), rejectsStatus(401));
	await assert.rejects(
		service.readProject(a.id, actor),
		rejectsStatus(403),
		'already resolved principal is revalidated'
	);
	console.log(
		'Passed: tenant isolation, concurrent edits, deletion safety, imports, retries, scoped keys and revocation.'
	);
	const ordering = await service.createProject(owners[0], 'Ordering test');
	const items = [service.copyIcon(icon), service.copyIcon(icon), service.copyIcon(icon)];
	await service.saveChanges(
		ordering.id,
		{ userId: owners[0] },
		{
			operationId: op(),
			changes: items.map((data) => ({ iconId: data.id, expectedRevision: null, data }))
		}
	);
	const reorder = { operationId: op(), changes: [], order: [items[1].id, items[0].id] };
	const reordered = await service.saveChanges(ordering.id, { userId: owners[0] }, reorder);
	assert.deepEqual(
		reordered.icons.map((icon) => icon.id),
		[items[1].id, items[0].id, items[2].id],
		'reordering preserves concurrent additions'
	);
	assert.equal(
		(await service.saveChanges(ordering.id, { userId: owners[0] }, reorder)).revision,
		reordered.revision,
		'order retries are idempotent'
	);
	await assert.rejects(
		service.saveChanges(
			ordering.id,
			{ userId: owners[0] },
			{ operationId: op(), changes: [], order: [items[0].id, items[0].id] }
		),
		rejectsStatus(400)
	);
	console.log(
		'Passed: project icon ordering, preserving remote additions, order retry and validation.'
	);
	const doomedId = destination.projectId;
	assert.ok('icons' in importedState);
	const doomedIcon = importedState.icons[0];
	await service.saveChanges(
		doomedId,
		{ userId: owners[0] },
		{
			operationId: op(),
			changes: [
				{ iconId: doomedIcon.id, expectedRevision: 1, data: { ...doomedIcon, name: 'Prior edit' } }
			]
		}
	);
	const doomedKey = await service.createKey(doomedId, owners[0], 'Deleted project key');
	const doomedEvent = {
		request: new Request('http://localhost', {
			headers: { authorization: `Bearer ${doomedKey.secret}` }
		})
	} as Parameters<typeof service.principal>[0];
	const doomedActor = await service.principal(doomedEvent);
	await assert.rejects(service.deleteProject(doomedId, owners[1]), rejectsStatus(404));
	await service.readProject(doomedId, { userId: owners[0] });
	await service.deleteProject(doomedId, owners[0]);
	await service.deleteProject(doomedId, owners[0]);
	await assert.rejects(service.readProject(doomedId, { userId: owners[0] }), rejectsStatus(404));
	await assert.rejects(service.readProject(doomedId, doomedActor), rejectsStatus(404));
	await assert.rejects(service.principal(doomedEvent), rejectsStatus(401));
	await assert.rejects(
		service.saveChanges(doomedId, { userId: owners[0] }, { operationId: op(), changes: [] }),
		rejectsStatus(404)
	);
	await assert.rejects(
		service.importIcons(owners[0], { operationId: op(), projectId: doomedId, icons: [icon] }),
		rejectsStatus(404)
	);
	for (const table of [icons, projectKeys, iconSnapshots, projectEvents, projectOperations]) {
		assert.equal(
			(
				await db
					.select({ projectId: table.projectId })
					.from(table)
					.where(eq(table.projectId, doomedId))
			).length,
			0,
			'project content and access records are removed'
		);
	}
	const [marker] = await db.select().from(projects).where(eq(projects.id, doomedId));
	assert.ok(marker.deletedAt);
	assert.equal(marker.name, '', 'deleted project name is erased');
	assert.equal(
		(await db.select().from(importOperations).where(eq(importOperations.projectId, doomedId)))
			.length,
		1,
		'import retry marker survives deletion'
	);
	await assert.rejects(
		service.importIcons(owners[0], imported),
		rejectsStatus(404),
		'retrying an old new-project import cannot recreate the deleted project'
	);
	for (const project of await service.listProjects(owners[0]))
		await service.deleteProject(project.id, owners[0]);
	assert.deepEqual(
		await service.listProjects(owners[0]),
		[],
		'deleting the default and last project never reseeds it'
	);
	assert.equal(
		(await service.listProjects(owners[1])).length,
		1,
		'other account projects are untouched'
	);
	await service.createProject(owners[0], 'After deletion');
	assert.equal(
		(await service.listProjects(owners[0])).length,
		1,
		'new projects can still be created'
	);
	console.log(
		'Passed: owner-only deletion, safe retries, content/key removal, stale writes blocked, and no default-project resurrection.'
	);
} finally {
	await db.delete(user).where(inArray(user.id, owners));
	await sqlClient.end();
}
