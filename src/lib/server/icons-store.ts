import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { validateIcons } from '../core/authoring';
import { seed } from '../core/seed';
import type { ActivityEntry, ActivityKind, Icon } from '../core/types';

export type { ActivityEntry, ActivityKind };

export interface ActivityInput {
	kind: ActivityKind;
	name?: string;
	iconId?: string;
}

export interface StoreData {
	icons: Icon[];
	revision: string;
	/** Recent MCP mutations (newest last) used by the editor for optimistic UI. */
	activity: ActivityEntry[];
}

export class RevisionConflictError extends Error {
	current: StoreData;
	constructor(current: StoreData) {
		super('The icon store changed while saving.');
		this.name = 'RevisionConflictError';
		this.current = current;
	}
}

const resolvePath = (p: string) => (isAbsolute(p) ? p : resolve(process.cwd(), p));

/** Legacy JSON store path (imported once when the SQLite database is first created). */
export function getLegacyStorePath(): string {
	const env = process.env.KATA_ICONS_FILE;
	if (env) return resolvePath(env);
	return fileURLToPath(new URL('../../../.kata/icons.json', import.meta.url));
}

/** Path to the SQLite icon store shared by the app and the MCP server. */
export function getStorePath(): string {
	const env = process.env.KATA_ICONS_DB;
	if (env) return resolvePath(env);
	const legacy = getLegacyStorePath();
	return /\.json$/i.test(legacy) ? legacy.replace(/\.json$/i, '.db') : `${legacy}.db`;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (
	key TEXT PRIMARY KEY,
	value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS icons (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	position INTEGER NOT NULL,
	data TEXT NOT NULL,
	updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS icons_position ON icons(position);
CREATE TABLE IF NOT EXISTS snapshots (
	revision INTEGER PRIMARY KEY,
	created_at INTEGER NOT NULL,
	icons TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS activity (
	id TEXT PRIMARY KEY,
	kind TEXT NOT NULL,
	name TEXT NOT NULL,
	icon_id TEXT,
	started_at INTEGER NOT NULL,
	finished_at INTEGER
);
CREATE INDEX IF NOT EXISTS activity_started ON activity(started_at);
`;

const SNAPSHOT_LIMIT = 100;
const ACTIVITY_TTL = 15_000;
const ACTIVITY_RETENTION = 60_000;
const ACTIVITY_LIMIT = 20;
/** Keep a completed MCP write marked as in-progress just long enough for the editor to show its skeleton row. */
const AI_WORK_VISIBLE_MS = 1400;

/** Open a connection and make sure schema + initial data exist. */
function openDb(): DatabaseSync {
	const file = getStorePath();
	mkdirSync(dirname(file), { recursive: true });
	const db = new DatabaseSync(file);
	try {
		db.exec('PRAGMA busy_timeout = 5000;');
		const mode = db.prepare('PRAGMA journal_mode').get() as { journal_mode: string } | undefined;
		if (mode?.journal_mode.toLowerCase() !== 'wal') db.exec('PRAGMA journal_mode = WAL;');
		db.exec('PRAGMA synchronous = NORMAL;');
		db.exec(SCHEMA);
		ensureInitialized(db);
		return db;
	} catch (err) {
		db.close();
		throw err;
	}
}

function loadLegacyOrSeed(): unknown {
	const legacy = getLegacyStorePath();
	let text: string;
	try {
		text = readFileSync(legacy, 'utf8');
	} catch (err) {
		if ((err as NodeJS.ErrnoException).code === 'ENOENT') return seed();
		throw err;
	}
	try {
		return JSON.parse(text);
	} catch (err) {
		throw new Error(`Legacy icon store at ${legacy} is not valid JSON: ${(err as Error).message}`);
	}
}

function rollbackQuietly(db: DatabaseSync) {
	try {
		db.exec('ROLLBACK');
	} catch {
		/* no active transaction */
	}
}

function transaction<T>(db: DatabaseSync, immediate: boolean, fn: () => T): T {
	db.exec(immediate ? 'BEGIN IMMEDIATE' : 'BEGIN');
	try {
		const result = fn();
		db.exec('COMMIT');
		return result;
	} catch (err) {
		rollbackQuietly(db);
		throw err;
	}
}

/** Import the legacy JSON file (or seed icons) exactly once. */
function ensureInitialized(db: DatabaseSync) {
	const initialized = db.prepare("SELECT 1 AS ok FROM meta WHERE key = 'revision'").get();
	if (initialized) return;
	transaction(db, true, () => {
		const again = db.prepare("SELECT 1 AS ok FROM meta WHERE key = 'revision'").get();
		if (again) return;
		const normalized = validateIcons(loadLegacyOrSeed());
		writeIcons(db, normalized, 1);
	});
}

function readActivity(db: DatabaseSync): ActivityEntry[] {
	const cutoff = Date.now() - ACTIVITY_TTL;
	const rows = db
		.prepare(
			`SELECT id, kind, name, icon_id, started_at, finished_at FROM activity
			 WHERE started_at >= ?
			 ORDER BY CASE WHEN finished_at IS NULL THEN 0 ELSE 1 END, started_at ASC
			 LIMIT ?`
		)
		.all(cutoff, ACTIVITY_LIMIT) as {
		id: string;
		kind: string;
		name: string;
		icon_id: string | null;
		started_at: number;
		finished_at: number | null;
	}[];
	return rows.map((row) => ({
		id: row.id,
		kind: row.kind as ActivityKind,
		name: row.name,
		iconId: row.icon_id ?? undefined,
		startedAt: row.started_at,
		finishedAt: row.finished_at ?? undefined
	}));
}

function readCurrent(db: DatabaseSync): StoreData {
	const revRow = db.prepare("SELECT value FROM meta WHERE key = 'revision'").get() as
		{ value: string } | undefined;
	if (!revRow) throw new Error('Icon store is not initialized.');
	const rev = Number(revRow.value);
	if (!Number.isSafeInteger(rev) || rev < 1) throw new Error('Icon store has an invalid revision.');
	const rows = db.prepare('SELECT data FROM icons ORDER BY position ASC').all() as {
		data: string;
	}[];
	// An empty icon table is a valid reset state. App clients retain their local
	// collection and MCP clients can repopulate the store by creating an icon.
	const icons = rows.length
		? validateIcons(rows.map((row) => JSON.parse(row.data) as unknown))
		: [];
	return { icons, revision: String(rev), activity: readActivity(db) };
}

function startActivity(db: DatabaseSync, input: ActivityInput, startedAt: number): string {
	const id = randomUUID();
	db.prepare('DELETE FROM activity WHERE started_at < ?').run(startedAt - ACTIVITY_RETENTION);
	db.prepare(
		'INSERT INTO activity (id, kind, name, icon_id, started_at, finished_at) VALUES (?, ?, ?, ?, ?, NULL)'
	).run(id, input.kind, input.name?.trim() || 'icon', input.iconId ?? null, startedAt);
	return id;
}

function describeActivity(
	db: DatabaseSync,
	id: string,
	before: Icon[],
	after: Icon[],
	input: ActivityInput
) {
	const beforeMap = new Map(before.map((i) => [i.id, i]));
	const afterMap = new Map(after.map((i) => [i.id, i]));
	let affected: Icon | undefined;
	if (input.kind === 'delete') affected = before.find((i) => !afterMap.has(i.id));
	else
		affected =
			after.find((i) => !beforeMap.has(i.id)) ??
			after.find((i) => JSON.stringify(i) !== JSON.stringify(beforeMap.get(i.id)));
	db.prepare('UPDATE activity SET name = ?, icon_id = ? WHERE id = ?').run(
		affected?.name ?? input.name?.trim() ?? 'icon',
		affected?.id ?? input.iconId ?? null,
		id
	);
}

function finalizeActivitySoon(id: string) {
	const timer = setTimeout(() => {
		try {
			const db = openDb();
			try {
				db.prepare('UPDATE activity SET finished_at = ? WHERE id = ?').run(Date.now(), id);
			} finally {
				db.close();
			}
		} catch {
			/* the activity expires on its own if the process is gone */
		}
	}, AI_WORK_VISIBLE_MS);
	timer.unref?.();
}

function discardActivity(db: DatabaseSync, id: string) {
	try {
		db.prepare('DELETE FROM activity WHERE id = ?').run(id);
	} catch {
		/* best effort */
	}
}

function writeIcons(db: DatabaseSync, icons: Icon[], revision: number) {
	const now = Date.now();
	db.exec('DELETE FROM icons');
	const insert = db.prepare(
		'INSERT INTO icons (id, name, position, data, updated_at) VALUES (?, ?, ?, ?, ?)'
	);
	icons.forEach((icon, position) => {
		insert.run(icon.id, icon.name, position, JSON.stringify(icon), now);
	});
	db.prepare(
		"INSERT INTO meta (key, value) VALUES ('revision', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
	).run(String(revision));
	db.prepare('INSERT INTO snapshots (revision, created_at, icons) VALUES (?, ?, ?)').run(
		revision,
		now,
		JSON.stringify(icons)
	);
	db.prepare('DELETE FROM snapshots WHERE revision <= ?').run(revision - SNAPSHOT_LIMIT);
}

/** Read the current icon store and its revision from a consistent snapshot. */
export async function loadStore(): Promise<StoreData> {
	const db = openDb();
	try {
		return transaction(db, false, () => readCurrent(db));
	} finally {
		db.close();
	}
}

/**
 * Atomically mutate the icon store (cross-process safe via SQLite's
 * BEGIN IMMEDIATE + WAL). The callback runs synchronously so the write
 * transaction always sees and commits one consistent icon list.
 */
export async function updateStore<T>(
	fn: (icons: Icon[]) => T,
	activity?: ActivityInput
): Promise<{
	result: T;
	data: StoreData;
}> {
	const db = openDb();
	const startedAt = Date.now();
	let activityId: string | null = null;
	try {
		if (activity) activityId = startActivity(db, activity, startedAt);
		let result: T;
		try {
			result = transaction(db, true, () => {
				const current = readCurrent(db);
				const icons = structuredClone(current.icons);
				const nextResult = fn(icons);
				const normalized = validateIcons(icons);
				const revision = Number(current.revision) + 1;
				if (activityId) {
					describeActivity(db, activityId, current.icons, normalized, activity!);
				}
				writeIcons(db, normalized, revision);
				return nextResult;
			});
		} catch (err) {
			if (activityId) discardActivity(db, activityId);
			throw err;
		}
		if (activityId) finalizeActivitySoon(activityId);
		return { result, data: readCurrent(db) };
	} finally {
		db.close();
	}
}

/**
 * Replace the whole icon list (used by the app's sync endpoint). The check
 * against `baseRevision` and the write happen in the same immediate SQLite
 * transaction, so concurrent app/MCP writers cannot overwrite each other.
 * On a stale revision throws RevisionConflictError with the latest store.
 */
export async function replaceStore(rawIcons: unknown, baseRevision?: string): Promise<StoreData> {
	const next = validateIcons(rawIcons);
	const db = openDb();
	try {
		return transaction(db, true, () => {
			const current = readCurrent(db);
			if (baseRevision !== undefined && baseRevision !== current.revision) {
				throw new RevisionConflictError(current);
			}
			const revision = Number(current.revision) + 1;
			writeIcons(db, next, revision);
			return readCurrent(db);
		});
	} finally {
		db.close();
	}
}
