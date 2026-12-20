import { randomUUID } from 'node:crypto';
import { validateIcons } from '../src/lib/core/authoring.ts';
import type { Icon } from '../src/lib/core/types.ts';

export type ProjectStoreConfig = { apiUrl: string; projectId: string; key: string };
export type ProjectStoreData = {
	project: { id: string; name: string };
	icons: Icon[];
	revision: string;
	iconRevisions: Record<string, number>;
};
type Saved = ProjectStoreData & { conflicts: string[] };
type Write = {
	operationId: string;
	changes: { iconId: string; expectedRevision: number | null; data: Icon | null }[];
};
type Activity = { kind: 'create' | 'update' | 'delete'; name?: string; iconId?: string };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function readProjectConfig(env: Record<string, string | undefined>): ProjectStoreConfig {
	const apiUrl = env.KATA_API_URL?.trim();
	const projectId = env.KATA_PROJECT_ID?.trim();
	const key = env.KATA_PROJECT_KEY?.trim();
	if (!apiUrl || !projectId || !key)
		throw new Error(
			'Set KATA_API_URL, KATA_PROJECT_ID and KATA_PROJECT_KEY in your MCP client configuration. Generate a project key from Connect MCP in Kata.'
		);
	let url: URL;
	try {
		url = new URL(apiUrl);
	} catch {
		throw new Error(
			'KATA_API_URL must be the Kata app origin, for example https://kata.example.com.'
		);
	}
	const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
	if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local))
		throw new Error('Use HTTPS for KATA_API_URL. HTTP is allowed only on localhost.');
	if (url.username || url.password || url.search || url.hash || url.pathname !== '/')
		throw new Error(
			'KATA_API_URL must contain only the app origin, without credentials, path, query or fragment.'
		);
	if (!/^[A-Za-z0-9_-]{1,100}$/.test(projectId))
		throw new Error('KATA_PROJECT_ID is invalid. Copy it from the project’s Connect MCP dialog.');
	if (!/^kata_[A-Za-z0-9_-]{43}$/.test(key))
		throw new Error('KATA_PROJECT_KEY is invalid. Generate a project access key in Kata.');
	return { apiUrl: url.origin, projectId, key };
}

export class ProjectStoreError extends Error {
	constructor(
		message: string,
		public retryable = false
	) {
		super(message);
	}
}

/** One instance is permanently bound to a project. No local database fallback. */
export class ProjectIconStore {
	readonly endpoint: string;
	private queue: Promise<unknown> = Promise.resolve();
	private pending: Write | null = null;
	constructor(
		private config: ProjectStoreConfig,
		private send: typeof fetch = fetch
	) {
		this.endpoint = `${config.apiUrl}/api/projects/${encodeURIComponent(config.projectId)}`;
	}
	private serialize<T>(work: () => Promise<T>): Promise<T> {
		const task = this.queue.then(work);
		this.queue = task.catch(() => undefined);
		return task;
	}
	private async request(method: 'GET' | 'PUT', body?: Write): Promise<Saved> {
		let response: Response;
		try {
			response = await this.send(this.endpoint, {
				method,
				redirect: 'error',
				cache: 'no-store',
				signal: AbortSignal.timeout(15_000),
				headers: {
					Authorization: `Bearer ${this.config.key}`,
					Accept: 'application/json',
					...(body ? { 'content-type': 'application/json' } : {})
				},
				...(body ? { body: JSON.stringify(body) } : {})
			});
		} catch {
			throw new ProjectStoreError(
				'Could not reach Kata. Check KATA_API_URL and whether the app is running.',
				true
			);
		}
		if (response.status === 401)
			throw new ProjectStoreError(
				'Project key is invalid, expired or revoked. Generate a new key in the project’s Connect MCP dialog.'
			);
		if (response.status === 403)
			throw new ProjectStoreError(
				'This access key does not belong to the configured project. Use the key and project ID from the same Connect MCP dialog.'
			);
		if (response.status === 404)
			throw new ProjectStoreError('The configured project is unavailable or has been deleted.');
		if (!response.ok) {
			// Do not echo upstream bodies or request headers into an AI conversation.
			throw new ProjectStoreError(
				`Kata could not complete the ${method === 'PUT' ? 'save' : 'read'} (HTTP ${response.status}).${method === 'PUT' ? ' Read the current project before repeating the tool.' : ''}`,
				response.status >= 500
			);
		}
		let raw: Saved;
		try {
			raw = await response.json();
			if (
				!raw ||
				raw.project?.id !== this.config.projectId ||
				typeof raw.project.name !== 'string' ||
				typeof raw.revision !== 'string' ||
				!Array.isArray(raw.icons) ||
				!raw.iconRevisions ||
				typeof raw.iconRevisions !== 'object'
			)
				throw new Error();
			for (const icon of raw.icons)
				if (!Number.isSafeInteger(raw.iconRevisions[icon.id]) || raw.iconRevisions[icon.id] < 1)
					throw new Error();
			raw.icons = raw.icons.length ? validateIcons(raw.icons) : [];
			if (
				method === 'PUT' &&
				(!Array.isArray(raw.conflicts) || raw.conflicts.some((id) => typeof id !== 'string'))
			)
				throw new Error();
		} catch {
			throw new ProjectStoreError(
				'Kata returned an invalid project response. A save may have completed; inspect the project before repeating it.',
				method === 'PUT'
			);
		}
		return raw;
	}
	private async settlePending(): Promise<Saved | null> {
		const pending = this.pending;
		if (!pending) return null;
		for (let attempt = 0; ; attempt++) {
			try {
				const result = await this.request('PUT', pending);
				this.pending = null;
				return result;
			} catch (e) {
				if (!(e instanceof ProjectStoreError) || !e.retryable) {
					this.pending = null;
					throw e;
				}
				if (attempt >= 1)
					throw new ProjectStoreError(
						'The save could not be confirmed. Its operation ID is kept for a safe retry. Reconnect to Kata, then read the project before repeating the edit.'
					);
			}
		}
	}
	load(): Promise<ProjectStoreData> {
		return this.serialize(async () => {
			await this.settlePending();
			return this.request('GET');
		});
	}
	update<T>(
		fn: (icons: Icon[]) => T,
		_activity?: Activity
	): Promise<{ result: T; data: ProjectStoreData }> {
		return this.serialize(async () => {
			await this.settlePending();
			const before = await this.request('GET');
			const working = structuredClone(before.icons);
			const result = fn(working);
			const after = working.length ? validateIcons(working) : [];
			const old = new Map(before.icons.map((icon) => [icon.id, icon]));
			const next = new Map(after.map((icon) => [icon.id, icon]));
			const changes: Write['changes'] = [];
			for (const id of new Set([...old.keys(), ...next.keys()])) {
				if (!same(old.get(id), next.get(id)))
					changes.push({
						iconId: id,
						expectedRevision: old.has(id) ? before.iconRevisions[id] : null,
						data: next.get(id) ?? null
					});
			}
			// Even a no-op must authenticate against the configured project first.
			if (!changes.length) return { result, data: before };
			this.pending = { operationId: randomUUID(), changes };
			const saved = (await this.settlePending())!;
			if (saved.conflicts.length)
				throw new ProjectStoreError(
					`The concurrent edit was preserved. Conflict icon IDs: ${saved.conflicts.join(', ')}. Do not repeat the mutation; call list_icons/get_icon to inspect both versions.`
				);
			return { result, data: saved };
		});
	}
}

let instance: ProjectIconStore | undefined;
function store() {
	return (instance ??= new ProjectIconStore(readProjectConfig(process.env)));
}
export function getStorePath() {
	return store().endpoint;
}
export function loadStore() {
	return store().load();
}
export function updateStore<T>(fn: (icons: Icon[]) => T, activity?: Activity) {
	return store().update(fn, activity);
}
