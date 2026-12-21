import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { and, eq, desc, sql } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { db, repositories } from './db';
import {
	mcpActivities,
	projects,
	icons,
	projectKeys,
	projectEvents,
	iconSnapshots,
	projectOperations,
	importOperations,
	user
} from './db/schema';
import { validateIcons } from '../core/authoring';
import type { ActivityKind, Icon, Shape } from '../core/types';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Principal = { userId: string; keyId?: never } | { keyId: string; userId?: never };
const digest = (key: string) => createHash('sha256').update(key).digest('hex');
export function signedIn(event: Pick<RequestEvent, 'locals'>) {
	if (!event.locals.user) error(401, 'Sign in to access projects.');
	if (!event.locals.user.emailVerified) error(403, 'Verify your email before accessing projects.');
	return event.locals.user.id;
}
export async function principal(event: RequestEvent): Promise<Principal> {
	const authorization = event.request.headers.get('authorization');
	if (!authorization) return { userId: signedIn(event) };
	if (!authorization.startsWith('Bearer kata_') || authorization.length > 256)
		error(401, 'Invalid project key.');
	const key = await repositories.projectKeys.findFirst({
		where: { hash: digest(authorization.slice(7)) }
	});
	if (!key || key.revokedAt || key.expiresAt <= new Date())
		error(401, 'Invalid or expired project key.');
	return { keyId: key.id };
}
async function authorize(tx: Tx, projectId: string, actor: Principal, lock = false) {
	const query = tx.select().from(projects).where(eq(projects.id, projectId));
	const [project] = await (lock ? query.for('update') : query);
	if (!project || project.deletedAt) error(404, 'Project not found.');
	if (actor.keyId) {
		const [key] = await tx
			.select()
			.from(projectKeys)
			.where(and(eq(projectKeys.id, actor.keyId), eq(projectKeys.projectId, projectId)));
		if (!key || key.revokedAt || key.expiresAt <= new Date()) error(403, 'Project access denied.');
	} else if (project.ownerUserId !== actor.userId) error(404, 'Project not found.');
	return project;
}
function nameOf(value: unknown) {
	if (typeof value !== 'string' || !value.trim() || value.trim().length > 100)
		error(400, 'Use a name of 1–100 characters.');
	return value.trim();
}
function operationId(value: unknown) {
	if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{8,100}$/.test(value))
		error(400, 'A valid operationId is required.');
	return value;
}
export function copyIcon(icon: Icon): Icon {
	const copy = structuredClone(icon);
	copy.id = randomUUID();
	const shapes = (list: Shape[]) =>
		list.forEach((s) => {
			s.id = randomUUID();
			if (s.children) shapes(s.children);
		});
	for (const variant of copy.variants) {
		variant.id = randomUUID();
		shapes(variant.shapes);
	}
	return copy;
}
async function snapshot(tx: Tx, projectId: string) {
	const [project] = await tx.select().from(projects).where(eq(projects.id, projectId));
	const rows = await tx
		.select()
		.from(icons)
		.where(and(eq(icons.projectId, projectId), eq(icons.deleted, false)))
		.orderBy(icons.position);
	return {
		project,
		revision: String(project.revision),
		icons: rows.map((r) => r.data),
		iconRevisions: Object.fromEntries(rows.map((r) => [r.id, r.revision]))
	};
}
export async function listProjects(ownerUserId: string) {
	await db
		.insert(projects)
		.values({ id: `default-${ownerUserId}`, ownerUserId, name: 'My icons', isDefault: true })
		.onConflictDoNothing();
	return repositories.projects.findMany({
		where: { ownerUserId, deletedAt: null },
		orderBy: { updatedAt: 'desc' }
	});
}

export async function deleteProject(projectId: string, ownerUserId: string) {
	await db.transaction(async (tx) => {
		const [project] = await tx
			.select()
			.from(projects)
			.where(eq(projects.id, projectId))
			.for('update');
		if (!project || project.ownerUserId !== ownerUserId) error(404, 'Project not found.');
		if (project.deletedAt) return; // A retried deletion is safe.
		// Retain only a marker so the default project is never seeded again.
		await tx
			.update(projects)
			.set({
				deletedAt: new Date(),
				name: '',
				updatedAt: new Date(),
				revision: project.revision + 1
			})
			.where(eq(projects.id, projectId));
		await tx.delete(projectKeys).where(eq(projectKeys.projectId, projectId));
		await tx.delete(icons).where(eq(icons.projectId, projectId));
		await tx.delete(iconSnapshots).where(eq(iconSnapshots.projectId, projectId));
		await tx.delete(projectEvents).where(eq(projectEvents.projectId, projectId));
		await tx.delete(projectOperations).where(eq(projectOperations.projectId, projectId));
		await tx.delete(mcpActivities).where(eq(mcpActivities.projectId, projectId));
		// Import retry markers must survive so an acknowledged import cannot create
		// a new project again after the user deletes its destination.
	});
}
export async function createProject(ownerUserId: string, name: unknown) {
	const [project] = await db
		.insert(projects)
		.values({ id: randomUUID(), ownerUserId, name: nameOf(name) })
		.returning();
	return project;
}
async function recentActivities(tx: Tx, projectId: string) {
	const rows = await tx
		.select()
		.from(mcpActivities)
		.where(
			and(
				eq(mcpActivities.projectId, projectId),
				sql`(${mcpActivities.status} = 'running' and ${mcpActivities.startedAt} > now() - interval '2 minutes') or (${mcpActivities.finishedAt} > now() - interval '12 seconds' and ${mcpActivities.projectId} = ${projectId})`
			)
		)
		.orderBy(desc(mcpActivities.startedAt))
		.limit(50);
	return rows.map((row) => ({
		id: row.id,
		kind: row.kind,
		name: row.name,
		iconId: row.iconId ?? undefined,
		startedAt: row.startedAt.getTime(),
		finishedAt: row.finishedAt?.getTime(),
		failed: row.status === 'failed'
	}));
}
export async function startMcpActivity(
	projectId: string,
	actor: Principal,
	activity: { kind: ActivityKind; name: string; iconId?: string }
) {
	return db.transaction(async (tx) => {
		await authorize(tx, projectId, actor);
		await tx
			.delete(mcpActivities)
			.where(
				and(
					eq(mcpActivities.projectId, projectId),
					sql`${mcpActivities.startedAt} < now() - interval '10 minutes'`
				)
			);
		const id = randomUUID();
		await tx.insert(mcpActivities).values({ id, projectId, ...activity });
		return id;
	});
}
export async function finishMcpActivity(
	projectId: string,
	actor: Principal,
	id: string,
	details: { iconId?: string; name?: string; failed?: boolean }
) {
	return db.transaction(async (tx) => {
		await authorize(tx, projectId, actor);
		await tx
			.update(mcpActivities)
			.set({
				status: details.failed ? 'failed' : 'done',
				finishedAt: new Date(),
				...(details.iconId ? { iconId: details.iconId } : {}),
				...(details.name ? { name: details.name } : {})
			})
			.where(and(eq(mcpActivities.projectId, projectId), eq(mcpActivities.id, id)));
	});
}
export async function readProject(projectId: string, actor: Principal, revisionOnly = false) {
	return db.transaction(
		async (tx) => {
			const p = await authorize(tx, projectId, actor);
			const activity = await recentActivities(tx, projectId);
			if (revisionOnly) return { revision: String(p.revision), activity };
			return { ...(await snapshot(tx, projectId)), activity };
		},
		{ isolationLevel: 'repeatable read', accessMode: 'read only' }
	);
}
export async function saveChanges(
	projectId: string,
	actor: Principal,
	input: Record<string, unknown>
) {
	const op = operationId(input.operationId);
	if (!Array.isArray(input.changes) || input.changes.length > 1000)
		error(400, 'Expected at most 1000 changes.');
	const changes = input.changes.map((raw, index) => {
		if (!raw || typeof raw !== 'object') error(400, 'Invalid change.');
		const c = raw as { iconId: unknown; expectedRevision: unknown; data: unknown };
		if (typeof c.iconId !== 'string' || c.iconId.length > 100 || !c.iconId)
			error(400, 'Invalid icon ID.');
		if (
			c.expectedRevision !== null &&
			(!Number.isSafeInteger(c.expectedRevision) || Number(c.expectedRevision) < 1)
		)
			error(400, 'Invalid expected revision.');
		let data: Icon | null = null;
		try {
			data = c.data === null ? null : validateIcons([c.data])[0];
		} catch (e) {
			error(400, `changes[${index}] (${c.iconId}): ${(e as Error).message}`);
		}
		if (data && data.id !== c.iconId) error(400, 'Icon ID does not match.');
		return { iconId: c.iconId, expectedRevision: c.expectedRevision as number | null, data };
	});
	if (new Set(changes.map((c) => c.iconId)).size !== changes.length)
		error(400, 'Duplicate icon changes.');
	let order: string[] | undefined;
	if (input.order !== undefined) {
		if (
			!Array.isArray(input.order) ||
			input.order.length > 10_000 ||
			input.order.some((id) => typeof id !== 'string' || !id || id.length > 100)
		)
			error(400, 'Invalid icon order.');
		order = input.order as string[];
		if (new Set(order).size !== order.length) error(400, 'Duplicate icons in order.');
	}
	return db.transaction(async (tx) => {
		const project = await authorize(tx, projectId, actor, true);
		const [done] = await tx
			.select()
			.from(projectOperations)
			.where(
				and(eq(projectOperations.projectId, projectId), eq(projectOperations.operationId, op))
			);
		if (done) return { ...(await snapshot(tx, projectId)), ...done.result };
		const conflicts: string[] = [],
			affected: string[] = [];
		let nextPosition =
			Number(
				(
					await tx
						.select({ max: sql<number>`coalesce(max(${icons.position}), -1)` })
						.from(icons)
						.where(eq(icons.projectId, projectId))
				)[0].max
			) + 1;
		for (const change of changes) {
			const [existing] = await tx
				.select()
				.from(icons)
				.where(and(eq(icons.projectId, projectId), eq(icons.id, change.iconId)));
			if (
				existing &&
				!existing.deleted &&
				change.data &&
				JSON.stringify(existing.data) === JSON.stringify(change.data)
			)
				continue;
			if (
				(!existing && change.expectedRevision !== null) ||
				(existing && change.expectedRevision !== existing.revision)
			) {
				if (change.data) {
					const copy = copyIcon(change.data);
					copy.name = `${copy.name} (conflict copy)`;
					await tx.insert(icons).values({
						id: copy.id,
						projectId,
						name: copy.name,
						position: nextPosition++,
						data: copy
					});
					conflicts.push(copy.id);
					affected.push(copy.id);
				} else if (existing && !existing.deleted) {
					conflicts.push(existing.id);
				}
				continue;
			}
			if (!existing && !change.data) continue;
			if (existing) {
				await tx.insert(iconSnapshots).values({
					id: randomUUID(),
					projectId,
					iconId: existing.id,
					revision: existing.revision,
					data: existing.data
				});
				await tx
					.update(icons)
					.set({
						data: change.data ?? existing.data,
						name: change.data?.name ?? existing.name,
						deleted: change.data === null,
						revision: existing.revision + 1,
						updatedAt: new Date()
					})
					.where(and(eq(icons.projectId, projectId), eq(icons.id, existing.id)));
				// Keep the newest 20 recovery snapshots per icon.
				const history = await tx
					.select({ id: iconSnapshots.id })
					.from(iconSnapshots)
					.where(and(eq(iconSnapshots.projectId, projectId), eq(iconSnapshots.iconId, existing.id)))
					.orderBy(desc(iconSnapshots.createdAt))
					.offset(20);
				for (const old of history)
					await tx.delete(iconSnapshots).where(eq(iconSnapshots.id, old.id));
			} else if (change.data)
				await tx.insert(icons).values({
					id: change.data.id,
					projectId,
					name: change.data.name,
					position: nextPosition++,
					data: change.data
				});
			affected.push(change.iconId);
		}
		if (order) {
			const rows = await tx
				.select({ id: icons.id, position: icons.position })
				.from(icons)
				.where(and(eq(icons.projectId, projectId), eq(icons.deleted, false)))
				.orderBy(icons.position);
			const byId = new Map(rows.map((row) => [row.id, row]));
			const requested = new Set(order);
			// Keep concurrent additions and conflict copies, and never revive deleted IDs.
			const ids = [
				...order.filter((id) => byId.has(id)),
				...rows.filter((row) => !requested.has(row.id)).map((row) => row.id)
			];
			for (const [position, id] of ids.entries()) {
				if (byId.get(id)!.position === position) continue;
				await tx
					.update(icons)
					.set({ position })
					.where(and(eq(icons.projectId, projectId), eq(icons.id, id)));
				if (!affected.includes(id)) affected.push(id);
			}
		}
		if (affected.length) {
			const revision = project.revision + 1;
			await tx
				.update(projects)
				.set({ revision, updatedAt: new Date() })
				.where(eq(projects.id, projectId));
			await tx.insert(projectEvents).values({
				projectId,
				revision,
				type: conflicts.length ? 'conflict' : 'icons.updated',
				operationId: op,
				iconIds: affected
			});
		}
		await tx
			.insert(projectOperations)
			.values({ projectId, operationId: op, result: { conflicts } });
		return { ...(await snapshot(tx, projectId)), conflicts };
	});
}
export async function importIcons(ownerUserId: string, input: Record<string, unknown>) {
	const op = operationId(input.operationId);
	let imported: Icon[];
	try {
		imported = validateIcons(input.icons).map(copyIcon);
	} catch (e) {
		error(400, (e as Error).message);
	}
	if (imported.length > 1000) error(400, 'Import at most 1000 icons at once.');
	return db.transaction(async (tx) => {
		// Serialize imports for this account so a retried new-project import is idempotent.
		await tx.select().from(user).where(eq(user.id, ownerUserId)).for('update');
		const [done] = await tx
			.select()
			.from(importOperations)
			.where(
				and(eq(importOperations.ownerUserId, ownerUserId), eq(importOperations.operationId, op))
			);
		if (done) {
			await authorize(tx, done.projectId, { userId: ownerUserId });
			return { projectId: done.projectId };
		}
		let projectId: string;
		if (input.projectId) {
			if (typeof input.projectId !== 'string') error(400, 'Invalid destination.');
			await authorize(tx, input.projectId, { userId: ownerUserId }, true);
			projectId = input.projectId;
		} else {
			projectId = randomUUID();
			await tx.insert(projects).values({ id: projectId, ownerUserId, name: nameOf(input.name) });
		}
		let position =
			Number(
				(
					await tx
						.select({ max: sql<number>`coalesce(max(${icons.position}), -1)` })
						.from(icons)
						.where(eq(icons.projectId, projectId))
				)[0].max
			) + 1;
		for (const icon of imported)
			await tx
				.insert(icons)
				.values({ projectId, id: icon.id, name: icon.name, position: position++, data: icon });
		const [p] = await tx
			.update(projects)
			.set({ revision: sql`${projects.revision} + 1`, updatedAt: new Date() })
			.where(eq(projects.id, projectId))
			.returning();
		await tx.insert(projectEvents).values({
			projectId,
			revision: p.revision,
			type: 'icons.imported',
			operationId: op,
			iconIds: imported.map((i) => i.id)
		});
		await tx.insert(importOperations).values({ ownerUserId, operationId: op, projectId });
		return { projectId };
	});
}
export async function keysFor(projectId: string, ownerUserId: string) {
	return db.transaction(async (tx) => {
		await authorize(tx, projectId, { userId: ownerUserId });
		return tx
			.select({
				id: projectKeys.id,
				name: projectKeys.name,
				prefix: projectKeys.prefix,
				createdAt: projectKeys.createdAt,
				expiresAt: projectKeys.expiresAt,
				revokedAt: projectKeys.revokedAt
			})
			.from(projectKeys)
			.where(eq(projectKeys.projectId, projectId))
			.orderBy(desc(projectKeys.createdAt));
	});
}
export async function createKey(projectId: string, ownerUserId: string, name: unknown) {
	return db.transaction(async (tx) => {
		await authorize(tx, projectId, { userId: ownerUserId }, true);
		const secret = `kata_${randomBytes(32).toString('base64url')}`;
		const [key] = await tx
			.insert(projectKeys)
			.values({
				id: randomUUID(),
				projectId,
				name: nameOf(name),
				prefix: secret.slice(0, 12),
				hash: digest(secret),
				expiresAt: new Date(Date.now() + 90 * 86400000)
			})
			.returning({ id: projectKeys.id, name: projectKeys.name });
		return { ...key, secret };
	});
}
export async function revokeKey(projectId: string, ownerUserId: string, keyId: string) {
	await db.transaction(async (tx) => {
		await authorize(tx, projectId, { userId: ownerUserId }, true);
		const revoked = await tx
			.update(projectKeys)
			.set({ revokedAt: new Date() })
			.where(and(eq(projectKeys.projectId, projectId), eq(projectKeys.id, keyId)))
			.returning({ id: projectKeys.id });
		if (!revoked.length) error(404, 'Access key not found.');
	});
}
