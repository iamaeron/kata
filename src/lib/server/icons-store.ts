import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateIcons } from '../core/authoring';
import { seed } from '../core/seed';
import type { Icon } from '../core/types';

export interface StoreData {
	icons: Icon[];
	revision: string;
}

export class RevisionConflictError extends Error {
	current: StoreData;
	constructor(current: StoreData) {
		super('The icon store changed while saving.');
		this.name = 'RevisionConflictError';
		this.current = current;
	}
}

/** Path to the JSON icon store shared by the app and the MCP server. */
export function getStorePath(): string {
	const env = process.env.KATA_ICONS_FILE;
	if (env) return isAbsolute(env) ? env : resolve(process.cwd(), env);
	return fileURLToPath(new URL('../../../.kata/icons.json', import.meta.url));
}

const revisionOfText = (text: string) =>
	createHash('sha256').update(text).digest('hex').slice(0, 16);
const serialize = (icons: Icon[]) => JSON.stringify(icons, null, 2) + '\n';

let queue: Promise<unknown> = Promise.resolve();

/** Serialize store access inside this process (safe alongside atomic writes). */
function withLock<T>(fn: () => Promise<T>): Promise<T> {
	const run = queue.then(fn, fn);
	queue = run.then(
		() => undefined,
		() => undefined
	);
	return run;
}

async function writeTextAtomic(file: string, text: string) {
	await mkdir(dirname(file), { recursive: true });
	const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
	try {
		await writeFile(tmp, text, 'utf8');
		await rename(tmp, file);
	} catch (err) {
		await rm(tmp, { force: true }).catch(() => {});
		throw err;
	}
}

async function readStoreUnsafe(): Promise<StoreData> {
	const file = getStorePath();
	let text: string;
	try {
		text = await readFile(file, 'utf8');
	} catch (err) {
		if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
		const icons = validateIcons(seed());
		text = serialize(icons);
		await writeTextAtomic(file, text);
		return { icons, revision: revisionOfText(text) };
	}
	let parsed: unknown;
	try {
		parsed = JSON.parse(text);
	} catch (err) {
		throw new Error(`Icon store at ${file} is not valid JSON: ${(err as Error).message}`);
	}
	let icons: Icon[];
	try {
		icons = validateIcons(parsed);
	} catch (err) {
		throw new Error(`Icon store at ${file} is invalid: ${(err as Error).message}`);
	}
	return { icons, revision: revisionOfText(text) };
}

/** Read the current icon store, creating it from the starter icons if missing. */
export function loadStore(): Promise<StoreData> {
	return withLock(readStoreUnsafe);
}

/**
 * Mutate the icon store under a lock and persist the result atomically.
 * `fn` receives a fresh icons array and may mutate or splice it in place.
 */
export async function updateStore<T>(
	fn: (icons: Icon[]) => T | Promise<T>
): Promise<{ result: T; data: StoreData }> {
	return withLock(async () => {
		const current = await readStoreUnsafe();
		const icons = structuredClone(current.icons);
		const result = await fn(icons);
		const normalized = validateIcons(icons);
		const text = serialize(normalized);
		await writeTextAtomic(getStorePath(), text);
		return {
			result,
			data: { icons: normalized, revision: revisionOfText(text) }
		};
	});
}

/**
 * Replace the whole icon list (used by the app's sync endpoint). When
 * `baseRevision` is supplied and stale, throws RevisionConflictError with the
 * current store so the client can merge and retry.
 */
export async function replaceStore(rawIcons: unknown, baseRevision?: string): Promise<StoreData> {
	const next = validateIcons(rawIcons);
	return withLock(async () => {
		const current = await readStoreUnsafe();
		if (baseRevision !== undefined && baseRevision !== current.revision) {
			throw new RevisionConflictError(current);
		}
		const text = serialize(next);
		await writeTextAtomic(getStorePath(), text);
		return { icons: next, revision: revisionOfText(text) };
	});
}
