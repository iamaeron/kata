import { ApiError, apiRequest } from '@/api-client';
import { validateIcons } from './authoring';
import type { Editor } from './editor.svelte';
import type { ActivityEntry, Icon } from './types';

export type ProjectSnapshot = {
	activity?: ActivityEntry[];
	project: { id: string; name: string };
	revision: string;
	icons: Icon[];
	iconRevisions: Record<string, number>;
};
type Change = { iconId: string; expectedRevision: number | null; data: Icon | null };
type Pending = { operationId: string; changes: Change[]; sent: Icon[] };
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Carry edits made during a save onto its acknowledged snapshot, including deletions. */
export function rebasePendingEdits(sent: Icon[], current: Icon[], saved: Icon[]): Icon[] {
	const result = new Map(saved.map((icon) => [icon.id, icon]));
	const before = new Map(sent.map((icon) => [icon.id, icon]));
	const after = new Map(current.map((icon) => [icon.id, icon]));
	for (const id of new Set([...before.keys(), ...after.keys()])) {
		if (same(before.get(id), after.get(id))) continue;
		const icon = after.get(id);
		if (icon) result.set(id, icon);
		else result.delete(id);
	}
	if (
		!same(
			sent.map((icon) => icon.id),
			current.map((icon) => icon.id)
		)
	) {
		const currentIds = new Set(current.map((icon) => icon.id));
		return [
			...current.flatMap((icon) => (result.has(icon.id) ? [result.get(icon.id)!] : [])),
			...[...result.values()].filter((icon) => !currentIds.has(icon.id))
		];
	}
	return [...result.values()];
}

export class ProjectWorkspace {
	private base: ProjectSnapshot;
	private pending: Pending | null = null;
	private controller = new AbortController();
	private timer: ReturnType<typeof setTimeout> | undefined;
	private poll: ReturnType<typeof setInterval> | undefined;
	private saving = false;
	private polling = false;
	private stopped = false;
	private unauthorized = false;
	private cacheKey: string;
	private endpoint: string;

	constructor(
		private editor: Editor,
		snapshot: ProjectSnapshot,
		userId: string
	) {
		this.base = clone(snapshot);
		this.cacheKey = `kata:project:${userId}:${snapshot.project.id}`;
		this.endpoint = `/api/projects/${encodeURIComponent(snapshot.project.id)}`;
		let icons = snapshot.icons;
		try {
			const raw = localStorage.getItem(this.cacheKey);
			if (raw) {
				const cached = JSON.parse(raw) as {
					base: ProjectSnapshot;
					icons: Icon[];
					pending: Pending | null;
				};
				if (
					cached.base.project.id === snapshot.project.id &&
					(!same(cached.icons, cached.base.icons) || cached.pending)
				) {
					icons = cached.icons.length ? validateIcons(cached.icons) : [];
					this.base = cached.base;
					this.pending = cached.pending;
				}
			}
		} catch {
			/* An invalid cache must never replace the server snapshot. */
		}
		editor.loadCollection(icons, `${this.cacheKey}:icons`, snapshot.project.name);
		editor.onPersist = () => this.queueSave();
		editor.syncStatus = 'synced';
		editor.setActivities(snapshot.activity);
		this.cache();
		if (this.dirty) this.queueSave();
		this.poll = setInterval(() => void this.refresh(), 4000);
		document.addEventListener('visibilitychange', this.onVisibility);
		window.addEventListener('online', this.onOnline);
		window.addEventListener('pagehide', this.onPageHide);
	}
	get dirty() {
		return Boolean(this.pending) || !same(this.editor.icons, this.base.icons);
	}
	private cache() {
		try {
			localStorage.setItem(
				this.cacheKey,
				JSON.stringify({ base: this.base, icons: this.editor.icons, pending: this.pending })
			);
		} catch {
			this.editor.msg(
				'Browser backup is unavailable. Keep this page open until your changes are saved.'
			);
		}
	}
	private onVisibility = () => {
		if (!document.hidden) void this.refresh();
	};
	private onOnline = () => {
		if (!this.unauthorized) void this.flush();
	};
	private onPageHide = () => this.cache();
	private queueSave() {
		this.cache();
		if (this.unauthorized || this.stopped) return;
		this.editor.syncStatus = 'connecting';
		clearTimeout(this.timer);
		this.timer = setTimeout(() => void this.flush(), 550);
	}
	async flush(): Promise<boolean> {
		if (this.stopped || this.unauthorized) return !this.dirty;
		if (this.saving || this.editor.interactionActive) {
			this.queueSave();
			return false;
		}
		if (!this.dirty) {
			this.editor.syncStatus = 'synced';
			return true;
		}
		if (!this.pending) {
			const before = new Map(this.base.icons.map((icon) => [icon.id, icon]));
			const current = new Map(this.editor.icons.map((icon) => [icon.id, icon]));
			const changes: Change[] = [];
			for (const id of new Set([...before.keys(), ...current.keys()])) {
				if (!same(before.get(id), current.get(id)))
					changes.push({
						iconId: id,
						expectedRevision: this.base.iconRevisions[id] ?? null,
						data: clone(current.get(id) ?? null)
					});
			}
			this.pending = { operationId: crypto.randomUUID(), changes, sent: clone(this.editor.icons) };
		}
		const operation = this.pending;
		this.saving = true;
		this.editor.syncStatus = 'connecting';
		this.cache();
		try {
			const saved = await apiRequest<ProjectSnapshot & { conflicts: string[] }>(this.endpoint, {
				method: 'PUT',
				signal: this.controller.signal,
				body: JSON.stringify({
					operationId: operation.operationId,
					changes: operation.changes,
					order: operation.sent.map((icon) => icon.id)
				})
			});
			// Do not replace the collection while a gesture still holds its own before/original geometry.
			while (!this.stopped && this.editor.interactionActive) {
				await new Promise<void>((resolve) => setTimeout(resolve, 25));
			}
			if (this.stopped) return false;
			// A property drag may still be in progress; its live changes must survive the response.
			const icons = rebasePendingEdits(operation.sent, clone(this.editor.icons), saved.icons);
			this.base = saved;
			this.pending = null;
			this.editor.applyProjectIcons(icons);
			this.editor.syncError = '';
			this.editor.syncStatus = 'synced';
			if (saved.conflicts.length)
				this.editor.msg('Both versions were kept. Look for an icon named “conflict copy”.');
			this.cache();
			if (this.dirty) this.queueSave();
			return !this.dirty;
		} catch (e) {
			this.handleError(e);
			if (
				e instanceof ApiError &&
				[400, 413].includes(e.status) &&
				this.pending?.operationId === operation.operationId
			) {
				const changedSinceSend = !same(this.editor.icons, operation.sent);
				this.pending = null;
				this.cache();
				if (changedSinceSend) this.queueSave();
			}
			return false;
		} finally {
			this.saving = false;
		}
	}
	private async refresh() {
		if (
			this.stopped ||
			this.unauthorized ||
			document.hidden ||
			this.polling ||
			this.saving ||
			this.editor.interactionActive ||
			this.editor.syncStatus === 'error'
		)
			return;
		if (this.dirty) {
			this.queueSave();
			return;
		}
		this.polling = true;
		try {
			const revision = await apiRequest<{ revision: string; activity?: ActivityEntry[] }>(
				`${this.endpoint}/revision`,
				{
					signal: this.controller.signal
				}
			);
			if (!this.stopped) this.editor.setActivities(revision.activity);
			if (
				this.stopped ||
				this.dirty ||
				this.saving ||
				this.editor.interactionActive ||
				revision.revision === this.base.revision
			)
				return;
			const snapshot = await apiRequest<ProjectSnapshot>(this.endpoint, {
				signal: this.controller.signal
			});
			if (this.stopped || this.dirty || this.saving || this.editor.interactionActive) return;
			this.base = snapshot;
			this.editor.applyProjectIcons(snapshot.icons);
			this.cache();
		} catch (e) {
			this.handleError(e);
		} finally {
			this.polling = false;
		}
	}
	private handleError(e: unknown) {
		if (this.stopped) return;
		this.unauthorized = e instanceof ApiError && [401, 403, 404].includes(e.status);
		if (this.unauthorized) {
			clearInterval(this.poll);
			clearTimeout(this.timer);
		}
		this.editor.syncStatus = 'error';
		this.editor.syncError = this.unauthorized
			? 'Project access ended. Your unsaved work is kept in this browser. Sign in again to continue.'
			: e instanceof Error
				? e.message
				: 'Could not save your changes. Please retry.';
		this.cache();
	}
	retry() {
		if (this.unauthorized) {
			window.location.assign('/login');
			return;
		}
		void this.flush();
	}
	stop() {
		this.cache();
		this.stopped = true;
		this.controller.abort();
		clearTimeout(this.timer);
		clearInterval(this.poll);
		document.removeEventListener('visibilitychange', this.onVisibility);
		window.removeEventListener('online', this.onOnline);
		window.removeEventListener('pagehide', this.onPageHide);
		this.editor.onPersist = null;
	}
}
