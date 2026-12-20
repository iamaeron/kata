import {
	pgTable,
	text,
	integer,
	timestamp,
	boolean,
	jsonb,
	primaryKey,
	index,
	uniqueIndex
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import type { ActivityKind, Icon } from '../../core/types';
import { user } from './auth.schema';
export * from './auth.schema';
const time = (name: string) => timestamp(name, { withTimezone: true }).notNull().defaultNow();
export const projects = pgTable(
	'project',
	{
		id: text('id').primaryKey(),
		ownerUserId: text('owner_user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		isDefault: boolean('is_default').notNull().default(false),
		revision: integer('revision').notNull().default(0),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: time('created_at'),
		updatedAt: time('updated_at')
	},
	(t) => [
		index('project_owner_idx').on(t.ownerUserId),
		uniqueIndex('project_default_owner_idx')
			.on(t.ownerUserId)
			.where(sql`${t.isDefault} = true`)
	]
);
export const icons = pgTable(
	'icon',
	{
		id: text('id').notNull(),
		projectId: text('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		position: integer('position').notNull(),
		data: jsonb('data').$type<Icon>().notNull(),
		revision: integer('revision').notNull().default(1),
		deleted: boolean('deleted').notNull().default(false),
		updatedAt: time('updated_at')
	},
	(t) => [
		primaryKey({ columns: [t.projectId, t.id] }),
		index('icon_project_position_idx').on(t.projectId, t.position)
	]
);
export const projectKeys = pgTable(
	'project_key',
	{
		id: text('id').primaryKey(),
		projectId: text('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		prefix: text('prefix').notNull(),
		hash: text('hash').notNull(),
		createdAt: time('created_at'),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		revokedAt: timestamp('revoked_at', { withTimezone: true })
	},
	(t) => [uniqueIndex('project_key_hash_idx').on(t.hash)]
);
export const projectEvents = pgTable(
	'project_event',
	{
		projectId: text('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		revision: integer('revision').notNull(),
		type: text('type').notNull(),
		operationId: text('operation_id').notNull(),
		iconIds: jsonb('icon_ids').$type<string[]>().notNull(),
		createdAt: time('created_at')
	},
	(t) => [primaryKey({ columns: [t.projectId, t.revision] })]
);
export const iconSnapshots = pgTable(
	'icon_snapshot',
	{
		id: text('id').primaryKey(),
		projectId: text('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		iconId: text('icon_id').notNull(),
		revision: integer('revision').notNull(),
		data: jsonb('data').$type<Icon>().notNull(),
		createdAt: time('created_at')
	},
	(t) => [index('snapshot_project_icon_idx').on(t.projectId, t.iconId)]
);
export const projectOperations = pgTable(
	'project_operation',
	{
		projectId: text('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		operationId: text('operation_id').notNull(),
		result: jsonb('result').$type<{ conflicts: string[] }>().notNull(),
		createdAt: time('created_at')
	},
	(t) => [primaryKey({ columns: [t.projectId, t.operationId] })]
);
export const importOperations = pgTable(
	'import_operation',
	{
		ownerUserId: text('owner_user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		operationId: text('operation_id').notNull(),
		projectId: text('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		createdAt: time('created_at')
	},
	(t) => [primaryKey({ columns: [t.ownerUserId, t.operationId] })]
);

export const mcpActivities = pgTable(
	'mcp_activity',
	{
		id: text('id').primaryKey(),
		projectId: text('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		kind: text('kind').$type<ActivityKind>().notNull(),
		name: text('name').notNull(),
		iconId: text('icon_id'),
		status: text('status').notNull().default('running'),
		startedAt: time('started_at'),
		finishedAt: timestamp('finished_at', { withTimezone: true })
	},
	(t) => [index('mcp_activity_project_started_idx').on(t.projectId, t.startedAt)]
);
