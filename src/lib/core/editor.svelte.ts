import { historyRebaser } from './sync-history';
import { groupLayers, ungroupLayer } from './grouping';
import { formatSplitPath } from './split-segment';
import { SvelteSet } from 'svelte/reactivity';
import {
	boundsOf,
	centerOf,
	cloneShape,
	cloneShapes,
	fmtD,
	gridOf,
	DEFAULT_CORNER_SMOOTH,
	mk,
	moved,
	normDeg,
	parseD,
	radTargets,
	r2,
	rotated,
	scaled,
	scaledBy,
	rotBounds,
	rotOf,
	shiftRad,
	slug,
	sprite,
	ST,
	subtractShapes,
	svelteOf,
	svgOf,
	toD,
	tsxOf,
	uid
} from './geometry';
import { mergeIcons, validateIcons } from './authoring';
import { deleteSegment, fusePathPoints } from './boolean';
import { seed } from './seed';
import type { ActivityEntry, Box, Icon, Shape, Style, Tool, Variant, VariantKind } from './types';

type Saver = { save: (o: { filename: string; data: string | Blob }) => Promise<unknown> };

const TOOL_LABELS: Record<Tool, string> = {
	select: 'Select',
	rect: 'Rectangle',
	ellipse: 'Ellipse',
	line: 'Line',
	pen: 'Pen'
};

const emptyIcon: Icon = { id: '', name: '', variants: [{ id: '', name: 'Regular', shapes: [] }] };

export class Editor {
	icons = $state<Icon[]>([]);
	iconId = $state('');
	variantId = $state('');
	sel = new SvelteSet<string>();
	expanded = new SvelteSet<string>();
	tool = $state<Tool>('select');
	step = $state(1);
	keys = $state(true);
	style = $state<Style>(ST());
	pen = $state<{ pts: number[][] } | null>(null);
	draft = $state<Shape | null>(null);
	cursor = $state<number[] | null>(null);
	edit = $state<{ id: string; pi: number | null; pis: number[]; seg?: number | null } | null>(null);
	box = $state<Box | null>(null);
	message = $state('');
	toolToast = $state('');
	toolToastVersion = $state(0);
	size = $state(24);
	pngColor = $state('#161824');

	syncStatus = $state<'local' | 'connecting' | 'synced' | 'error'>('local');
	syncError = $state('');
	activities = $state<ActivityEntry[]>([]);
	private activityTimer: ReturnType<typeof setTimeout> | undefined;
	projectName = $state<string | null>(null);
	canvasInteraction = false;
	onPersist: (() => void) | null = null;
	private storageKey = 'glyphbench';
	undoStack = $state<string[]>([]);
	redoStack = $state<string[]>([]);
	dl: Saver | null = null;
	clipboard: Shape[] = [];
	pasteCount = 0;
	private remoteRevision: string | null = null;
	private baseSnapshot: Icon[] = [];
	private pushTimer: ReturnType<typeof setTimeout> | null = null;
	private pollTimer: ReturnType<typeof setInterval> | null = null;
	private pushInFlight = false;
	private pushQueued = false;
	private propertyBefore: string | null = null;
	private applyingRemote = false;
	private syncActive = false;
	private syncController: AbortController | null = null;
	private pullInFlight = false;

	get pendingActivities(): ActivityEntry[] {
		return this.activities.filter((a) => a.kind !== 'delete' && a.finishedAt === undefined);
	}

	constructor() {
		let loaded: Icon[] | null = null;
		try {
			const j = typeof localStorage !== 'undefined' ? localStorage.getItem('glyphbench') : null;
			loaded = j ? JSON.parse(j) : null;
		} catch {
			loaded = null;
		}
		const local =
			Array.isArray(loaded) && loaded.length > 0 && !!loaded[0].variants ? loaded : null;
		const initial = local ?? seed();
		this.icons = initial;
		this.iconId = initial[0]?.id ?? '';
		this.variantId = initial[0]?.variants[0].id ?? '';
		this.size = initial[0] ? gridOf(initial[0]) : 24;
	}

	get icon(): Icon {
		return this.icons.find((i) => i.id === this.iconId) ?? this.icons[0] ?? emptyIcon;
	}

	get variant(): Variant {
		const ic = this.icon;
		return ic.variants.find((v) => v.id === this.variantId) ?? ic.variants[0];
	}

	get shapes(): Shape[] {
		return this.variant.shapes;
	}

	get grid(): number {
		return gridOf(this.icon);
	}

	get selShapes(): Shape[] {
		const out: Shape[] = [];
		const walk = (list: Shape[]) => {
			for (const s of list) {
				if (this.sel.has(s.id)) {
					out.push(s);
					continue;
				}
				if (s.children) walk(s.children);
			}
		};
		walk(this.shapes);
		return out;
	}

	findShape(id: string, list: Shape[] = this.shapes): Shape | undefined {
		for (const s of list) {
			if (s.id === id) return s;
			if (s.children) {
				const hit = this.findShape(id, s.children);
				if (hit) return hit;
			}
		}
		return undefined;
	}
	renameLayer(id: string, name: string) {
		const shape = this.findShape(id);
		const trimmed = name.trim();
		if (shape && trimmed && trimmed !== shape.name) this.mutate(() => (shape.name = trimmed));
	}

	replaceShape(next: Shape, list: Shape[] = this.shapes): boolean {
		const i = list.findIndex((s) => s.id === next.id);
		if (i >= 0) {
			list[i] = next;
			return true;
		}
		for (const s of list) {
			if (s.children && this.replaceShape(next, s.children)) return true;
		}
		return false;
	}

	/** Map every selected shape (including children of subtract layers). */
	mapSelected(fn: (s: Shape) => Shape, list: Shape[] = this.shapes): Shape[] {
		return list.map((s) => {
			if (this.sel.has(s.id)) return fn(s);
			if (s.children) return { ...s, children: this.mapSelected(fn, s.children) };
			return s;
		});
	}

	removeSelected(list: Shape[] = this.shapes): Shape[] {
		const out: Shape[] = [];
		for (const s of list) {
			if (this.sel.has(s.id)) continue;
			if (s.children) {
				const kids = this.removeSelected(s.children);
				if (s.type === 'group' && !kids.length) continue;
				if (s.type === 'subtract' && kids.length < 2) {
					if (kids.length === 1) out.push(kids[0]);
					continue;
				}
				out.push({ ...s, children: kids });
			} else out.push(s);
		}
		return out;
	}

	toggleExpand(id: string) {
		if (this.expanded.has(id)) this.expanded.delete(id);
		else this.expanded.add(id);
	}

	get editShape(): Shape | undefined {
		return this.edit ? this.findShape(this.edit!.id) : undefined;
	}

	get code(): string {
		return svgOf(this.variant, this.size, this.grid);
	}

	get tsx(): string {
		return tsxOf(this.variant, this.size, this.grid);
	}

	get svelte(): string {
		return svelteOf(this.variant, this.size, this.grid);
	}

	msg(t: string) {
		this.message = t;
	}

	/* ---------- persistence / history ---------- */
	loadCollection(icons: Icon[], storageKey = 'glyphbench', projectName: string | null = null) {
		this.stopSync();
		this.onPersist = null;
		this.storageKey = storageKey;
		this.projectName = projectName;
		this.icons = JSON.parse(JSON.stringify(icons));
		this.iconId = this.icons[0]?.id ?? '';
		this.variantId = this.icons[0]?.variants[0].id ?? '';
		this.sel.clear();
		this.expanded.clear();
		this.undoStack = [];
		this.redoStack = [];
		this.clipboard = [];
		this.propertyBefore = null;
		this.canvasInteraction = false;
		this.pen = null;
		this.draft = null;
		this.edit = null;
		this.message = '';
		this.size = this.grid;
	}

	loadLocalCollection() {
		let icons = seed();
		try {
			const raw = localStorage.getItem('glyphbench');
			if (raw) icons = validateIcons(JSON.parse(raw));
		} catch {
			/* Keep unreadable local data available for manual recovery. */
		}
		this.loadCollection(icons);
	}

	private rebaseHistory(icons: Icon[]) {
		const rebase = historyRebaser(this.icons, icons);
		this.undoStack = this.undoStack.map(rebase);
		this.redoStack = this.redoStack.map(rebase);
		if (this.propertyBefore !== null) this.propertyBefore = rebase(this.propertyBefore);
	}

	applyProjectIcons(icons: Icon[]) {
		this.rebaseHistory(icons);
		this.icons = JSON.parse(JSON.stringify(icons));
		this.reconcileAfterIconsChange();
	}

	get interactionActive() {
		return (
			this.canvasInteraction ||
			this.propertyBefore !== null ||
			this.pen !== null ||
			this.draft !== null
		);
	}

	saveLocal() {
		try {
			localStorage.setItem(this.storageKey, JSON.stringify(this.icons));
		} catch {
			/* ignore */
		}
	}

	persist() {
		this.saveLocal();
		if (this.onPersist) {
			this.onPersist();
			return;
		}
		if (!this.applyingRemote) this.schedulePush();
	}

	private hasStoredLocalIcons(): boolean {
		try {
			const raw = localStorage.getItem('glyphbench');
			if (!raw) return false;
			const parsed = JSON.parse(raw);
			return Array.isArray(parsed) && parsed.length > 0 && !!parsed[0]?.variants;
		} catch {
			return false;
		}
	}

	private readSyncBase(): { revision: string; icons: Icon[] } | null {
		try {
			const raw = localStorage.getItem('glyphbench-mcp-base');
			if (!raw) return null;
			const parsed = JSON.parse(raw) as { revision?: unknown; icons?: unknown };
			if (typeof parsed.revision !== 'string' || !Array.isArray(parsed.icons)) return null;
			return {
				revision: parsed.revision,
				icons: parsed.icons.length ? validateIcons(parsed.icons) : []
			};
		} catch {
			return null;
		}
	}

	private saveSyncBase(icons: Icon[], revision: string) {
		try {
			localStorage.setItem('glyphbench-mcp-base', JSON.stringify({ revision, icons }));
		} catch {
			/* ignore */
		}
	}

	setActivities(raw: unknown) {
		clearTimeout(this.activityTimer);
		const next: ActivityEntry[] = [];
		if (Array.isArray(raw)) {
			for (const item of raw) {
				if (!item || typeof item !== 'object') continue;
				const r = item as Record<string, unknown>;
				if (
					typeof r.id !== 'string' ||
					typeof r.name !== 'string' ||
					(r.kind !== 'create' && r.kind !== 'update' && r.kind !== 'delete') ||
					typeof r.startedAt !== 'number'
				)
					continue;
				const expiry =
					typeof r.finishedAt === 'number' ? r.finishedAt + 12000 : r.startedAt + 120000;
				if (expiry <= Date.now()) continue;
				next.push({
					id: r.id,
					kind: r.kind,
					name: r.name,
					iconId: typeof r.iconId === 'string' ? r.iconId : undefined,
					startedAt: r.startedAt,
					finishedAt: typeof r.finishedAt === 'number' ? r.finishedAt : undefined,
					failed: r.failed === true
				});
			}
		}
		if (JSON.stringify(next) !== JSON.stringify(this.activities)) this.activities = next;
		if (next.length) {
			const expiry = Math.min(
				...next.map((a) =>
					a.finishedAt === undefined ? a.startedAt + 120000 : a.finishedAt + 12000
				)
			);
			this.activityTimer = setTimeout(
				() => this.setActivities(this.activities),
				Math.max(1, expiry - Date.now() + 1)
			);
		}
	}

	/** Connect to the local icon store shared with the Kata MCP server.
	 * Live sync is strictly opt-in so it can never touch existing localStorage
	 * icons unless the user chooses to connect. */
	async initSync(force = false) {
		if (typeof window === 'undefined') return;
		let enabled = force;
		if (!enabled) {
			try {
				enabled = localStorage.getItem('glyphbench-mcp-sync') === '1';
			} catch {
				enabled = false;
			}
		}
		this.stopSync();
		if (!enabled) return;
		const controller = new AbortController();
		this.syncController = controller;
		this.syncStatus = 'connecting';
		try {
			const res = await fetch('/api/icons', { cache: 'no-store', signal: controller.signal });
			if (!res.ok) throw new Error('Icon store endpoint is unavailable');
			const data = (await res.json()) as {
				icons?: unknown;
				revision?: unknown;
				activity?: unknown;
			};
			if (this.syncController !== controller) return;
			if (!Array.isArray(data.icons) || typeof data.revision !== 'string')
				throw new Error('Invalid icon store response');
			const remoteIcons = data.icons.length ? validateIcons(data.icons) : [];
			const local: Icon[] = JSON.parse(JSON.stringify(this.icons));
			const storedBase = this.readSyncBase();
			let nextIcons: Icon[];

			if (!remoteIcons.length) {
				// An intentionally reset store must never erase the browser collection.
				nextIcons = local;
			} else if (!this.hasStoredLocalIcons() && !storedBase) {
				// Truly first run with no local data: adopt the store.
				nextIcons = remoteIcons;
			} else if (storedBase) {
				// The previous shared snapshot distinguishes a local deletion from a
				// remote addition. In particular, unchanged seeded icons deleted in
				// this browser must stay deleted when reconnecting.
				nextIcons = this.mergeSyncIcons(storedBase.icons, local, remoteIcons);
			} else {
				// With no prior baseline, starter icons cannot be distinguished from
				// intentionally deleted local defaults. Keep local state authoritative
				// for seed IDs while still importing icons created through MCP.
				try {
					if (!localStorage.getItem('glyphbench-pre-mcp-backup'))
						localStorage.setItem('glyphbench-pre-mcp-backup', JSON.stringify(local));
				} catch {
					/* ignore */
				}
				const localIds = new Set(local.map((i) => i.id));
				const localNames = new Set(local.map((i) => i.name.toLowerCase()));
				nextIcons = [...local];
				for (const remote of remoteIcons) {
					if (remote.id.startsWith('seed-icon-')) continue;
					if (localIds.has(remote.id) || localNames.has(remote.name.toLowerCase())) continue;
					nextIcons.push(remote);
				}
			}
			this.remoteRevision = data.revision;
			// The common ancestor must reflect what is actually in the remote store.
			// Local-only icons belong to our changeset; including them in the base
			// would make their absence remotely look like a remote deletion later.
			this.baseSnapshot = JSON.parse(JSON.stringify(remoteIcons));
			this.setActivities(data.activity);
			this.applyRemoteIcons(nextIcons);
			this.saveSyncBase(remoteIcons, data.revision);
			const shouldPush = JSON.stringify(nextIcons) !== JSON.stringify(remoteIcons);
			this.syncActive = true;
			this.syncStatus = 'synced';
			this.pollTimer = setInterval(() => void this.pullRemote(), 500);
			if (shouldPush) void this.pushRemote();
		} catch (err) {
			if (this.syncController !== controller) return;
			this.syncError = err instanceof Error ? err.message : String(err);
			this.syncStatus = 'local';
		}
	}

	enableSync() {
		try {
			localStorage.setItem('glyphbench-mcp-sync', '1');
		} catch {
			/* ignore */
		}
		void this.initSync(true);
	}

	disableSync() {
		try {
			localStorage.removeItem('glyphbench-mcp-sync');
		} catch {
			/* ignore */
		}
		this.stopSync();
	}

	/** Stop transport work without changing the user's saved connection preference. */
	stopSync() {
		this.syncController?.abort();
		this.syncController = null;
		if (this.pollTimer) clearInterval(this.pollTimer);
		this.pollTimer = null;
		if (this.pushTimer) clearTimeout(this.pushTimer);
		this.pushTimer = null;
		this.pushInFlight = false;
		this.pullInFlight = false;
		this.pushQueued = false;
		this.syncActive = false;
		this.syncError = '';
		this.setActivities([]);
		this.syncStatus = 'local';
	}

	private reconcileAfterIconsChange() {
		if (!this.icons.length) return;
		if (!this.icons.find((i) => i.id === this.iconId)) {
			this.iconId = this.icons[0].id;
			this.variantId = this.icons[0].variants[0].id;
		} else {
			const ic = this.icon;
			if (!ic.variants.find((v) => v.id === this.variantId)) this.variantId = ic.variants[0].id;
		}
		const keep = [...this.sel].filter((id) => !!this.findShape(id));
		this.setSel(keep);
		this.validateEdit();
		this.size = gridOf(this.icon);
	}

	private applyRemoteIcons(icons: Icon[]) {
		this.rebaseHistory(icons);
		this.applyingRemote = true;
		try {
			this.icons = icons;
			this.reconcileAfterIconsChange();
			this.saveLocal();
		} finally {
			this.applyingRemote = false;
		}
	}

	/** Merge sync changes while treating absent starter icons as local deletions. */
	private mergeSyncIcons(base: Icon[], local: Icon[], remote: Icon[]): Icon[] {
		const localIds = new Set(local.map((icon) => icon.id));
		const remoteForMerge = remote.filter(
			(icon) => !icon.id.startsWith('seed-icon-') || localIds.has(icon.id)
		);
		return mergeIcons(base, local, remoteForMerge);
	}

	private schedulePush() {
		if (!this.syncActive) return;
		if (this.pushTimer) clearTimeout(this.pushTimer);
		this.pushTimer = setTimeout(() => {
			this.pushTimer = null;
			void this.pushRemote();
		}, 200);
	}

	private async pushRemote() {
		if (!this.syncActive || this.applyingRemote || this.remoteRevision === null) return;
		if (this.propertyBefore !== null) {
			this.pushQueued = true;
			return;
		}
		if (this.pushInFlight) {
			this.pushQueued = true;
			return;
		}
		const controller = this.syncController;
		if (!controller) return;
		this.pushInFlight = true;
		try {
			const snapshot: Icon[] = JSON.parse(JSON.stringify(this.icons));
			const res = await fetch('/api/icons', {
				method: 'PUT',
				signal: controller.signal,
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ icons: snapshot, baseRevision: this.remoteRevision })
			});
			if (res.status === 409) {
				const data = (await res.json()) as {
					icons?: unknown;
					revision?: unknown;
					activity?: unknown;
				};
				if (this.syncController !== controller) return;
				if (!Array.isArray(data.icons) || typeof data.revision !== 'string')
					throw new Error('Invalid conflict response');
				const remoteIcons = data.icons.length ? validateIcons(data.icons) : [];
				this.remoteRevision = data.revision;
				this.setActivities(data.activity);
				const current: Icon[] = JSON.parse(JSON.stringify(this.icons));
				const merged = remoteIcons.length
					? this.mergeSyncIcons(this.baseSnapshot, current, remoteIcons)
					: current;
				// Keep the common ancestor tied to the remote snapshot. The merged list
				// still contains local changes that must be retried against this revision.
				this.baseSnapshot = JSON.parse(JSON.stringify(remoteIcons));
				this.applyRemoteIcons(merged);
				this.saveSyncBase(remoteIcons, data.revision);
				if (JSON.stringify(merged) !== JSON.stringify(remoteIcons)) this.pushQueued = true;
				else this.syncStatus = 'synced';
				return;
			}
			if (!res.ok) {
				let detail = '';
				try {
					const body = (await res.json()) as { error?: unknown };
					if (typeof body.error === 'string') detail = body.error;
				} catch {
					/* response may not contain JSON */
				}
				throw new Error(detail || `Icon store returned HTTP ${res.status}`);
			}
			const data = (await res.json()) as {
				icons?: unknown;
				revision?: unknown;
				activity?: unknown;
			};
			if (this.syncController !== controller) return;
			if (typeof data.revision !== 'string') throw new Error('Invalid save response');
			const saved =
				Array.isArray(data.icons) && data.icons.length ? validateIcons(data.icons) : snapshot;
			const changedDuringPush = JSON.stringify(this.icons) !== JSON.stringify(snapshot);
			this.remoteRevision = data.revision;
			this.baseSnapshot = JSON.parse(JSON.stringify(saved));
			if (!changedDuringPush && JSON.stringify(saved) !== JSON.stringify(snapshot))
				this.applyRemoteIcons(saved);
			this.setActivities(data.activity);
			this.saveSyncBase(saved, data.revision);
			this.syncError = '';
			this.syncStatus = 'synced';
			if (changedDuringPush) this.pushQueued = true;
		} catch (err) {
			if (this.syncController !== controller) return;
			this.syncError = err instanceof Error ? err.message : String(err);
			this.syncStatus = 'error';
		} finally {
			if (this.syncController === controller) {
				this.pushInFlight = false;
				if (this.pushQueued && this.syncActive) {
					this.pushQueued = false;
					void this.pushRemote();
				}
			}
		}
	}

	private async pullRemote() {
		if (this.pullInFlight) return;
		if (
			this.propertyBefore !== null ||
			!this.syncActive ||
			this.syncStatus === 'error' ||
			this.pushInFlight ||
			this.applyingRemote
		)
			return;
		const controller = this.syncController;
		if (!controller) return;
		this.pullInFlight = true;
		try {
			const res = await fetch('/api/icons', { cache: 'no-store', signal: controller.signal });
			if (!res.ok) return;
			const data = (await res.json()) as {
				icons?: unknown;
				revision?: unknown;
				activity?: unknown;
			};
			if (this.syncController !== controller || !this.syncActive || this.pushInFlight) return;
			if (!Array.isArray(data.icons) || typeof data.revision !== 'string') return;
			if (this.propertyBefore !== null) return;
			this.setActivities(data.activity);
			const localDirty = JSON.stringify(this.icons) !== JSON.stringify(this.baseSnapshot);
			if (data.revision === this.remoteRevision) {
				if (localDirty) {
					if (!this.pushTimer && !this.pushInFlight) this.schedulePush();
				} else this.syncStatus = 'synced';
				return;
			}
			const remoteIcons = data.icons.length ? validateIcons(data.icons) : [];
			this.remoteRevision = data.revision;
			if (!remoteIcons.length) {
				// Preserve this browser's collection when the remote store is reset.
				this.baseSnapshot = [];
				this.saveSyncBase([], data.revision);
				if (!this.pushTimer && !this.pushInFlight) this.schedulePush();
				this.syncStatus = 'synced';
				return;
			}
			if (localDirty) {
				// Three-way merge: keep local edits, add remote additions, keep remote edits to untouched icons
				const current: Icon[] = JSON.parse(JSON.stringify(this.icons));
				const merged = this.mergeSyncIcons(this.baseSnapshot, current, remoteIcons);
				this.baseSnapshot = JSON.parse(JSON.stringify(remoteIcons));
				this.applyRemoteIcons(merged);
				this.saveSyncBase(remoteIcons, data.revision);
				// After merging remote changes, push our local edits
				if (!this.pushTimer && !this.pushInFlight) this.schedulePush();
			} else {
				// No local changes: adopt remote directly
				this.baseSnapshot = JSON.parse(JSON.stringify(remoteIcons));
				this.applyRemoteIcons(remoteIcons);
				this.saveSyncBase(remoteIcons, data.revision);
			}
			this.syncStatus = 'synced';
		} catch {
			/* transient polling failure; keep the last status */
		} finally {
			if (this.syncController === controller) this.pullInFlight = false;
		}
	}

	private recordUndo(before: string) {
		this.undoStack.push(before);
		if (this.undoStack.length > 80) this.undoStack.shift();
		this.redoStack = [];
	}

	mutate(fn: () => void) {
		this.recordUndo(JSON.stringify(this.icons));
		fn();
		this.validateEdit();
		this.persist();
	}

	restore(from: string[], to: string[]) {
		if (!from.length) return;
		to.push(JSON.stringify(this.icons));
		this.icons = JSON.parse(from.pop()!);
		if (!this.icons.find((i) => i.id === this.iconId)) this.iconId = this.icons[0]?.id ?? '';
		this.variantId = this.variant.id;
		this.size = gridOf(this.icon);
		const keep = [...this.sel].filter((id) => !!this.findShape(id));
		this.setSel(keep);
		this.validateEdit();
		this.persist();
	}

	undo() {
		this.restore(this.undoStack, this.redoStack);
	}

	redo() {
		this.restore(this.redoStack, this.undoStack);
	}

	validateEdit() {
		if (this.edit) {
			const es = this.editShape;
			if (!es || es.type !== 'path') this.edit = null;
		}
	}

	setSel(ids: Iterable<string>) {
		this.sel.clear();
		for (const id of ids) this.sel.add(id);
	}

	setTool(t: Tool) {
		this.tool = t;
		this.pen = null;
		this.edit = null;
		this.toolToast = `Currently using ${TOOL_LABELS[t]}`;
		this.toolToastVersion++;
	}

	/* ---------- selection ---------- */
	selectIcon(id: string) {
		this.iconId = id;
		this.variantId = this.icon.variants[0].id;
		this.size = gridOf(this.icon);
		this.sel.clear();
		this.expanded.clear();
	}

	selectVariant(id: string) {
		this.variantId = id;
		this.sel.clear();
		this.expanded.clear();
	}

	selectLayer(id: string, shift: boolean) {
		if (shift) {
			if (this.sel.has(id)) this.sel.delete(id);
			else this.sel.add(id);
		} else this.setSel([id]);
	}

	/* ---------- icons / variants ---------- */
	newIcon(size = 24) {
		this.mutate(() => {
			const i: Icon = {
				id: uid(),
				name: 'icon-' + (this.icons.length + 1),
				size,
				variants: [{ id: uid(), name: 'Regular', shapes: [] }]
			};
			this.icons.push(i);
			this.iconId = i.id;
			this.variantId = i.variants[0].id;
			this.sel.clear();
		});
		this.size = size;
	}

	setGrid(size: number) {
		const from = this.grid;
		if (!size || size === from) return;
		const k = size / from;
		this.mutate(() => {
			const ic = this.icon;
			ic.size = size;
			ic.variants.forEach((v) => {
				v.shapes = v.shapes.map((s) => scaledBy(s, k));
			});
		});
		this.size = size;
		this.msg(`Canvas set to ${size} × ${size}.`);
	}

	addSeedIcon(name: string) {
		const template = seed().find((i) => i.name === name);
		if (!template) {
			this.msg(`Starter icon "${name}" was not found.`);
			return;
		}
		const icon: Icon = {
			id: uid(),
			name: template.name,
			size: template.size ?? 24,
			variants: template.variants.map((v) => ({
				id: uid(),
				name: v.name,
				shapes: cloneShapes(v.shapes)
			}))
		};
		this.mutate(() => {
			this.icons.push(icon);
			this.iconId = icon.id;
			this.variantId = icon.variants[0].id;
			this.sel.clear();
			this.expanded.clear();
		});
		this.size = gridOf(icon);
		this.msg(`Added ${icon.name} to your icons.`);
	}

	dupIcon(id = this.iconId) {
		const from = this.icons.findIndex((i) => i.id === id);
		if (from < 0) return;
		this.mutate(() => {
			const src = this.icons[from];
			const i: Icon = {
				id: uid(),
				name: src.name + '-copy',
				size: src.size ?? 24,
				variants: src.variants.map((v) => ({
					id: uid(),
					name: v.name,
					shapes: cloneShapes(v.shapes)
				}))
			};
			this.icons.splice(from + 1, 0, i);
			this.iconId = i.id;
			this.variantId = i.variants[0].id;
			this.sel.clear();
			this.expanded.clear();
		});
		this.size = gridOf(this.icon);
	}

	delIcon(id = this.iconId) {
		if (this.icons.length < 2) {
			this.msg('Keep at least one icon.');
			return;
		}
		const idx = this.icons.findIndex((i) => i.id === id);
		if (idx < 0) return;
		const active = this.iconId === id;
		this.mutate(() => {
			this.icons.splice(idx, 1);
			if (active) {
				const next = this.icons[Math.min(idx, this.icons.length - 1)];
				this.iconId = next.id;
				this.variantId = next.variants[0].id;
				this.sel.clear();
				this.expanded.clear();
			}
		});
		if (active) this.size = gridOf(this.icon);
	}

	renameIcon(name: string, id = this.iconId) {
		const icon = this.icons.find((icon) => icon.id === id);
		if (icon) this.mutate(() => (icon.name = name.trim() || 'icon'));
	}

	moveIcon(dragId: string, targetId: string, after: boolean) {
		const from = this.icons.findIndex((i) => i.id === dragId);
		if (from < 0 || dragId === targetId) return;
		const to = this.icons.findIndex((i) => i.id === targetId);
		if (to < 0) return;
		// Insertion index before removal: dragging down shifts the target left by one.
		const insert = after ? to + (from < to ? 0 : 1) : to - (from < to ? 1 : 0);
		if (insert === from) return;
		this.mutate(() => {
			const [item] = this.icons.splice(from, 1);
			this.icons.splice(insert, 0, item);
		});
	}

	/** Reorder a layer in the visual (top-to-bottom) list. */
	moveShape(dragId: string, targetId: string, below: boolean) {
		const n = this.shapes.length;
		const from = this.shapes.findIndex((s) => s.id === dragId);
		const to = this.shapes.findIndex((s) => s.id === targetId);
		if (from < 0 || to < 0 || dragId === targetId) return;
		const vf = n - 1 - from;
		const vt = n - 1 - to;
		let vi = below ? vt + 1 : vt;
		if (vf < vi) vi--;
		vi = Math.max(0, Math.min(n - 1, vi));
		const arrIdx = n - 1 - vi;
		if (arrIdx === from) return;
		this.mutate(() => {
			const [s] = this.shapes.splice(from, 1);
			this.shapes.splice(arrIdx, 0, s);
		});
	}

	renameVariant(name: string, id = this.variantId) {
		const v = this.icon.variants.find((x) => x.id === id);
		if (!v) return;
		this.mutate(() => (v.name = name.trim() || 'Variant'));
	}

	addVariant(kind: VariantKind) {
		const duotone = (s: Shape): Shape => {
			const o: Shape = { ...s };
			if (s.children) o.children = s.children.map(duotone);
			if (o.type === 'subtract') {
				const base = o.children?.[0];
				if (base) {
					o.fill = base.fill;
					o.stroke = base.stroke;
					o.fillOpacity = base.fillOpacity;
					o.strokeOpacity = base.strokeOpacity;
				}
				return o;
			}
			const closed =
				o.type === 'rect' || o.type === 'ellipse' || (o.type === 'path' && /Z/.test(o.d ?? ''));
			if (closed && o.stroke !== 'none' && o.sw > 0) {
				if (o.fill === 'none') o.fill = o.stroke;
				o.fillOpacity = 0.2;
			}
			return o;
		};
		this.mutate(() => {
			const v = this.variant;
			const n = cloneShapes(v.shapes);
			n.forEach((s) => {
				if (kind === 'bold') s.sw = Math.min(4, r2(s.sw * 1.5));
				if (kind === 'light') s.sw = r2(1.5 * (this.grid / 24));
				if (
					kind === 'filled' &&
					s.fill === 'none' &&
					(s.type === 'rect' || s.type === 'ellipse' || (s.type === 'path' && /Z/.test(s.d!)))
				)
					s.fill = s.stroke;
			});
			const nv: Variant = {
				id: uid(),
				name: kind === 'copy' ? v.name + ' copy' : kind[0].toUpperCase() + kind.slice(1),
				shapes: kind === 'duotone' ? n.map(duotone) : n
			};
			this.icon.variants.push(nv);
			this.variantId = nv.id;
			this.sel.clear();
		});
	}

	removeVariant(id = this.variantId) {
		const a = this.icon.variants;
		if (a.length < 2) {
			this.msg('An icon needs at least one variant.');
			return;
		}
		const idx = a.findIndex((v) => v.id === id);
		if (idx < 0) return;
		const active = this.variantId === id;
		this.mutate(() => {
			a.splice(idx, 1);
			if (active) {
				const next = a[Math.min(idx, a.length - 1)] ?? a[0];
				this.variantId = next.id;
				this.sel.clear();
				this.expanded.clear();
				this.edit = null;
			}
		});
	}

	/* ---------- shapes ---------- */
	delShapes() {
		if (!this.sel.size) return;
		this.mutate(() => {
			this.variant.shapes = this.removeSelected(this.shapes);
			this.sel.clear();
		});
	}

	dupShapes() {
		if (!this.sel.size) return;
		this.mutate(() => {
			const c = this.selShapes.map((s) => cloneShape(moved(s, 1, 1)));
			this.variant.shapes.push(...c);
			this.setSel(c.map((s) => s.id));
		});
	}

	copyShapes() {
		if (!this.sel.size) return;
		this.clipboard = JSON.parse(JSON.stringify(this.selShapes));
		this.pasteCount = 0;
		this.msg(
			this.clipboard.length === 1 ? 'Copied 1 shape.' : `Copied ${this.clipboard.length} shapes.`
		);
	}

	pasteShapes() {
		if (!this.clipboard.length) return;
		this.pasteCount++;
		const d = this.pasteCount;
		const c = this.clipboard.map((s) => cloneShape(moved(s, d, d)));
		this.mutate(() => {
			this.variant.shapes.push(...c);
			this.setSel(c.map((s) => s.id));
		});
		this.msg(c.length === 1 ? 'Pasted 1 shape.' : `Pasted ${c.length} shapes.`);
	}

	order(up: boolean) {
		if (!this.sel.size) return;
		this.mutate(() => {
			const a = this.shapes;
			if (up) {
				for (let i = a.length - 2; i >= 0; i--)
					if (this.sel.has(a[i].id) && !this.sel.has(a[i + 1].id))
						[a[i], a[i + 1]] = [a[i + 1], a[i]];
			} else
				for (let i = 1; i < a.length; i++)
					if (this.sel.has(a[i].id) && !this.sel.has(a[i - 1].id))
						[a[i], a[i - 1]] = [a[i - 1], a[i]];
		});
	}

	flatten() {
		const all = this.shapes;
		let t = all.filter((s) => this.sel.has(s.id));
		if (t.length < 2) t = all.slice();
		if (t.length < 2) {
			this.msg('Flatten needs at least two shapes.');
			return;
		}
		this.mutate(() => {
			const ids = new Set(t.map((s) => s.id));
			const top = Math.max(...t.map((s) => all.indexOf(s)));
			const p: Shape = {
				...t[0],
				id: uid(),
				type: 'path',
				d: t.map(toD).join(' '),
				fr: 'evenodd',
				rad: {},
				rot: 0
			};
			const out: Shape[] = [];
			all.forEach((s, i) => {
				if (!ids.has(s.id)) out.push(s);
				if (i === top) out.push(p);
			});
			this.variant.shapes = out;
			this.setSel([p.id]);
		});
		this.msg(`Flattened ${t.length} shapes into one path.`);
	}

	group() {
		try {
			const result = groupLayers(this.shapes, [...this.sel]);
			this.mutate(() => {
				this.variant.shapes = result.shapes;
				this.setSel([result.group.id]);
				this.expanded.add(result.group.id);
				this.edit = null;
			});
		} catch (e) {
			this.msg((e as Error).message);
		}
	}
	ungroup() {
		if (this.sel.size !== 1) return;
		try {
			const result = ungroupLayer(this.shapes, [...this.sel][0]);
			this.mutate(() => {
				this.variant.shapes = result.shapes;
				this.setSel(result.children.map((s) => s.id));
				this.edit = null;
			});
		} catch (e) {
			this.msg((e as Error).message);
		}
	}

	subtract() {
		// Stack order decides the roles: shapes are painted bottom-to-top, so the
		// lowest array index among the selection is the back/bottom layer.
		// That bottom layer is the minuend (the shape that stays); every upper
		// selected layer is a subtrahend cut out of it.
		const picked = this.shapes.filter((s) => this.sel.has(s.id));
		if (picked.length < 2) {
			this.msg('Select at least two top-level shapes to subtract.');
			return;
		}
		// The bottom-most selected shape is the base/minuend; the rest are cut from it.
		const base = picked[0];
		const subs = picked.slice(1);
		if (!subtractShapes(base, subs)) {
			this.msg('Subtract left nothing.');
			return;
		}
		this.mutate(() => {
			const all = this.shapes;
			const ids = new Set(picked.map((s) => s.id));
			const baseIdx = all.indexOf(base);
			const g: Shape = {
				id: uid(),
				type: 'subtract',
				fill: base.fill,
				stroke: base.stroke,
				sw: base.sw,
				cap: base.cap,
				fr: 'evenodd',
				rot: 0,
				children: picked
			};
			const out: Shape[] = [];
			all.forEach((s, i) => {
				if (!ids.has(s.id)) out.push(s);
				if (i === baseIdx) out.push(g);
			});
			this.variant.shapes = out;
			this.setSel([g.id]);
			this.expanded.add(g.id);
		});
		this.msg(
			`Subtracted ${subs.length} ${subs.length === 1 ? 'shape' : 'shapes'} — expand the layer to edit them.`
		);
	}

	snapShapes() {
		const q = this.step || 0.5;
		const f = (v: number) => r2(Math.round(v / q) * q);
		const t = this.selShapes.length ? this.selShapes : this.shapes;
		if (!t.length) return;
		const snap = (s: Shape) => {
			if (s.type === 'subtract' || s.type === 'group') {
				s.children?.forEach(snap);
				return;
			}
			if (s.type === 'path') {
				const a = parseD(s.d!);
				a.forEach((g) => {
					if (g.p) g.p = [f(g.p[0]), f(g.p[1])];
				});
				s.d = fmtD(a);
			} else if (s.type === 'line') {
				s.x1 = f(s.x1!);
				s.y1 = f(s.y1!);
				s.x2 = f(s.x2!);
				s.y2 = f(s.y2!);
			} else {
				const x2 = f(s.x! + s.w!),
					y2 = f(s.y! + s.h!);
				s.x = f(s.x!);
				s.y = f(s.y!);
				s.w = Math.max(q, x2 - s.x!);
				s.h = Math.max(q, y2 - s.y!);
			}
		};
		this.mutate(() => t.forEach(snap));
		this.msg('Snapped to the grid.');
	}

	/* ---------- properties ---------- */
	beginPropertyDrag() {
		if (this.sel.size) this.propertyBefore ??= JSON.stringify(this.icons);
	}

	endPropertyDrag() {
		const before = this.propertyBefore;
		if (before === null) return;
		this.propertyBefore = null;
		if (before !== JSON.stringify(this.icons)) {
			this.recordUndo(before);
			this.persist();
		} else if (this.pushQueued) {
			this.schedulePush();
		}
		this.pushQueued = false;
	}

	private changeProperty(fn: () => void) {
		if (this.propertyBefore === null) this.mutate(fn);
		else fn();
	}

	setProp(k: string, v: unknown) {
		if (!this.sel.size) {
			(this.style as unknown as Record<string, unknown>)[k] = v;
			return;
		}
		this.changeProperty(() =>
			this.selShapes
				.flatMap(function leaves(s): Shape[] {
					return s.type === 'group' ? (s.children ?? []).flatMap(leaves) : [s];
				})
				.forEach((s) => {
					if ((k === 'w' || k === 'h') && (s.type === 'ellipse' || s.type === 'rect')) {
						const dimension = Number(v);
						if (Number.isFinite(dimension))
							s[k] = Math.max(s.type === 'ellipse' ? 0 : 0.01, dimension);
						return;
					}
					if (s.type === 'path' && (k === 'x' || k === 'y' || k === 'w' || k === 'h')) {
						const b = boundsOf(s);
						const val = Number(v) || 0;
						if (k === 'x') {
							const q = moved(s, val - b.x, 0);
							s.d = q.d;
						} else if (k === 'y') {
							const q = moved(s, 0, val - b.y);
							s.d = q.d;
						} else if (k === 'w' && b.w > 1e-6) {
							const q = scaled(s, b.x, b.y, val / b.w, 1, b.x, b.y);
							s.d = q.d;
						} else if (k === 'h' && b.h > 1e-6) {
							const q = scaled(s, b.x, b.y, 1, val / b.h, b.x, b.y);
							s.d = q.d;
						}
						return;
					}
					if (
						s.type === 'subtract' &&
						['x', 'y', 'w', 'h', 'x1', 'y1', 'x2', 'y2', 'rx'].includes(k)
					)
						return;
					(s as unknown as Record<string, unknown>)[k] = v;
				})
		);
	}

	/** Point indices picked in point-edit mode, or null when every corner applies. */
	editPointIdx(): number[] | null {
		if (!this.edit) return null;
		if (this.edit.pis?.length) return this.edit.pis;
		return this.edit.pi != null ? [this.edit.pi] : null;
	}

	radVals(): number[] {
		const picked = this.editPointIdx();
		const vals: number[] = [];
		(this.edit ? [this.editShape] : this.selShapes).forEach((s) => {
			if (!s) return;
			const all = radTargets(s, null);
			const t = picked ? picked.filter((i) => all?.includes(i)) : all;
			if (!t?.length) return;
			if (s.type === 'rect' || s.type === 'subtract') vals.push(s.rx || 0);
			else t.forEach((i) => vals.push(+(s.rad?.[i] ?? 0)));
		});
		return vals;
	}

	applyRadius(v: number) {
		const picked = this.editPointIdx();
		const jobs = (this.edit ? [this.editShape] : this.selShapes)
			.filter((s): s is Shape => !!s)
			.map((s) => {
				const all = radTargets(s, null);
				return { s, idx: picked ? picked.filter((i) => all?.includes(i)) : all };
			})
			.filter((j) => j.idx?.length);
		if (!jobs.length) {
			this.msg('No corners can be rounded on this selection.');
			return;
		}
		this.changeProperty(() =>
			jobs.forEach(({ s, idx }) => {
				if (s.type === 'subtract') s.rx = v;
				else if (s.type === 'rect') s.rx = Math.min(v, s.w! / 2, s.h! / 2);
				else {
					const r = { ...(s.rad || {}) };
					idx!.forEach((i) => (r[i] = v));
					s.rad = r;
				}
			})
		);
	}

	smoothVals(): number[] {
		const picked = this.editPointIdx();
		const vals: number[] = [];
		(this.edit ? [this.editShape] : this.selShapes).forEach((s) => {
			if (!s) return;
			if (s.type === 'subtract') {
				vals.push(s.smooth ?? DEFAULT_CORNER_SMOOTH);
				return;
			}
			if (s.type !== 'path') return;
			const all = radTargets(s, null);
			const t = picked ? picked.filter((i) => all?.includes(i)) : all;
			if (!t?.some((i) => +(s.rad?.[i] ?? 0) > 0)) return;
			vals.push(s.smooth ?? DEFAULT_CORNER_SMOOTH);
		});
		return vals;
	}

	applySmooth(v: number) {
		const picked = this.editPointIdx();
		const jobs = (this.edit ? [this.editShape] : this.selShapes)
			.filter((s): s is Shape => !!s && (s.type === 'path' || s.type === 'subtract'))
			.map((s) => {
				const all = radTargets(s, null);
				return { s, idx: picked ? picked.filter((i) => all?.includes(i)) : all };
			})
			.filter((j) => j.s.type === 'subtract' || j.idx?.some((i) => +(j.s.rad?.[i] ?? 0) > 0));
		if (!jobs.length) {
			this.msg('No rounded corners can be smoothed on this selection.');
			return;
		}
		const val = Math.max(0, Math.min(1, v));
		this.changeProperty(() => jobs.forEach(({ s }) => (s.smooth = val)));
	}

	/* ---------- rotation ---------- */
	rotVals(): number[] {
		return this.selShapes.map((s) => rotOf(s));
	}

	/** Pivot for group rotation: the shape's center, or the selection's bounds center. */
	selPivot(): number[] | null {
		const t = this.selShapes;
		if (!t.length) return null;
		if (t.length === 1) return centerOf(t[0]);
		let x1 = 1e9,
			y1 = 1e9,
			x2 = -1e9,
			y2 = -1e9;
		t.forEach((s) => {
			const b = rotBounds(s);
			x1 = Math.min(x1, b.x);
			y1 = Math.min(y1, b.y);
			x2 = Math.max(x2, b.x + b.w);
			y2 = Math.max(y2, b.y + b.h);
		});
		return [r2((x1 + x2) / 2), r2((y1 + y2) / 2)];
	}

	rotateSelection(deg: number) {
		if (!this.sel.size || !deg) return;
		const p = this.selPivot() ?? undefined;
		this.mutate(() => {
			this.variant.shapes = this.mapSelected((s) => rotated(s, deg, p));
		});
	}

	/** Scale selected shapes together about their combined center, including strokes. */
	scaleSelection(percent: number) {
		if (!Number.isFinite(percent) || percent <= 0 || percent === 100) return;
		const pivot = this.selPivot();
		if (!pivot) return;
		const factor = percent / 100;
		this.mutate(() => {
			this.variant.shapes = this.mapSelected((shape) =>
				moved(scaledBy(shape, factor), pivot[0] * (1 - factor), pivot[1] * (1 - factor))
			);
		});
		this.msg(`Scaled selection to ${percent}%.`);
	}

	nudgeSelection(dx: number, dy: number) {
		if (!this.sel.size) return;
		this.mutate(() => {
			this.variant.shapes = this.mapSelected((s) => moved(s, dx, dy));
		});
	}

	deleteShapeById(id: string, list: Shape[] = this.shapes): Shape[] {
		const out: Shape[] = [];
		for (const s of list) {
			if (s.id === id) continue;
			if (s.children) {
				const kids = this.deleteShapeById(id, s.children);
				if (s.type === 'group' && !kids.length) continue;
				if (kids.length !== s.children.length) {
					if (s.type === 'subtract' && kids.length < 2) {
						if (kids.length === 1) out.push(kids[0]);
						continue;
					}
					out.push({ ...s, children: kids });
					continue;
				}
			}
			out.push(s);
		}
		return out;
	}

	/** Set an absolute angle on each selected shape, spinning about its own center. */
	setRot(deg: number) {
		if (!this.sel.size) return;
		this.mutate(() => {
			this.variant.shapes = this.mapSelected((s) => rotated(s, normDeg(deg) - rotOf(s)));
		});
	}

	/** Flip the selection horizontally and/or vertically around its combined center,
	 * mirroring each shape's geometry too (like Figma's flip). */
	flip(h: boolean, v: boolean) {
		if (!this.sel.size) return;
		const t = this.selShapes;
		if (!t.length) return;
		let x1 = 1e9,
			y1 = 1e9,
			x2 = -1e9,
			y2 = -1e9;
		t.forEach((s) => {
			const b = rotBounds(s);
			x1 = Math.min(x1, b.x);
			y1 = Math.min(y1, b.y);
			x2 = Math.max(x2, b.x + b.w);
			y2 = Math.max(y2, b.y + b.h);
		});
		const cx = r2((x1 + x2) / 2);
		const cy = r2((y1 + y2) / 2);
		this.mutate(() => {
			this.variant.shapes = this.mapSelected((s) => {
				const c = centerOf(s);
				let o: Shape = { ...s };
				if (h || v) {
					o = scaled(o, c[0], c[1], h ? -1 : 1, v ? -1 : 1, c[0], c[1]);
					// mirroring reverses the sense of rotation
					const nr = (h ? -1 : 1) * (v ? -1 : 1) * rotOf(o);
					if (nr) o = { ...o, rot: nr };
				}
				const dx = h ? r2(2 * (cx - c[0])) : 0;
				const dy = v ? r2(2 * (cy - c[1])) : 0;
				if (dx || dy) o = moved(o, dx, dy);
				return o;
			});
		});
	}

	/* ---------- points editing ---------- */
	editPts(id: string) {
		const s = this.findShape(id);
		if (!s) return;
		if (s.type === 'subtract' || s.type === 'group') {
			this.msg('Expand the container layer and pick a child shape to edit its points.');
			return;
		}
		this.mutate(() => {
			const wasPrimitive = s.type !== 'path';
			if (s.type === 'rect') {
				const q = Math.min(s.rx || 0, s.w! / 2, s.h! / 2);
				s.d = toD({ ...s, rx: 0 });
				s.type = 'path';
				s.rad = q > 0 ? { 0: q, 1: q, 2: q, 3: q } : {};
			} else if (s.type !== 'path') {
				s.d = toD(s);
				s.type = 'path';
			} else if (rotOf(s)) {
				s.d = toD(s);
			}
			if (wasPrimitive) {
				// A path stores its geometry in `d`; remove the old primitive fields
				// so the converted shape can be saved and synced.
				delete s.x;
				delete s.y;
				delete s.w;
				delete s.h;
				delete s.rx;
				delete s.x1;
				delete s.y1;
				delete s.x2;
				delete s.y2;
			}
			// Rotation is baked into the path data so edit points stay in canvas space.
			s.rot = 0;
			this.setSel([id]);
			this.edit = { id, pi: null, pis: [], seg: null };
		});
		this.msg(
			'Editing points: drag to move, Shift-click to multi-select, click a small circle to add one, click a segment and press Delete to remove it, Esc finishes.'
		);
	}

	delPt() {
		const s = this.editShape;
		if (!s) return;
		const selected = new Set(
			this.edit!.pis?.length ? this.edit!.pis : this.edit!.pi != null ? [this.edit!.pi] : []
		);
		if (!selected.size) return;
		const a = parseD(s.d!);
		const pointCount = a.filter((x) => x.p).length;
		if (pointCount - selected.size < 2) {
			this.msg('A path needs at least two points.');
			return;
		}
		this.mutate(() => {
			for (const i of [...selected].sort((m, n) => n - m)) {
				if (!a[i] || !a[i].p) continue;
				const [r] = a.splice(i, 1);
				if (r.c === 'M' && a[i] && (a[i].c === 'L' || a[i].c === 'A' || a[i].c === 'C'))
					a[i] = { ...a[i], c: 'M' };
				s.rad = shiftRad(s.rad, i, -1);
			}
			s.d = fmtD(a);
			this.edit!.pi = null;
			this.edit!.pis = [];
		});
	}

	fusePts() {
		const s = this.editShape;
		const selected = this.edit?.pis ?? [];
		if (!s || s.type !== 'path' || selected.length < 2) return;
		const a = parseD(s.d!);
		const points = selected.map((i) => a[i]?.p).filter((p): p is number[] => !!p);
		if (points.length < 2) return;
		const x = r2(points.reduce((sum, p) => sum + p[0], 0) / points.length);
		const y = r2(points.reduce((sum, p) => sum + p[1], 0) / points.length);
		const fused = fusePathPoints(a, selected, [x, y]);
		if (!fused.ok) {
			this.msg(
				fused.reason === 'different-subpaths'
					? 'Fuse points works within one subpath.'
					: 'A path needs at least two points.'
			);
			return;
		}
		this.mutate(() => {
			if (s.rad) {
				const next: Record<number, number> = {};
				for (const [k, v] of Object.entries(s.rad)) {
					const nk = fused.map.get(+k);
					if (nk != null) next[nk] = v;
				}
				s.rad = next;
			}
			s.d = fmtD(fused.segs);
			const keep = fused.map.get(fused.keep);
			if (this.edit && keep != null) {
				this.edit.pi = keep;
				this.edit.pis = [keep];
				this.edit.seg = null;
			}
		});
		this.msg(`Fused ${points.length} points into one.`);
	}

	delSeg() {
		const s = this.editShape;
		const idx = this.edit?.seg;
		if (!s || s.type !== 'path' || idx == null || !s.d) return;
		const a = parseD(s.d);
		const seg = a[idx];
		if (!seg || seg.c === 'M') return;
		const res = deleteSegment(a, idx);
		if (!res) {
			this.mutate(() => {
				this.variant.shapes = this.deleteShapeById(s.id);
				this.setSel([]);
				this.edit = null;
			});
			this.msg('Removed the path.');
			return;
		}
		this.mutate(() => {
			if (s.rad) {
				const nr: Record<number, number> = {};
				for (const [k, v] of Object.entries(s.rad)) {
					const nk = res.map.get(+k);
					if (nk != null) nr[nk] = v;
				}
				s.rad = nr;
			}
			s.d = formatSplitPath(res.segs);
			if (this.edit) {
				this.edit.seg = null;
				this.edit.pi = null;
				this.edit.pis = [];
			}
		});
	}

	toggleClose() {
		const s = this.editShape;
		if (!s) return;
		const a = parseD(s.d!);
		this.mutate(() => {
			if (a[a.length - 1].c === 'Z') a.pop();
			else a.push({ c: 'Z' });
			s.d = fmtD(a);
		});
	}

	penEnd(closed: boolean) {
		const P = this.pen ? this.pen.pts : [];
		this.pen = null;
		if (P.length < 2) return;
		this.mutate(() => {
			const s = mk(
				'path',
				{ d: 'M ' + P.map((q) => q.join(' ')).join(' L ') + (closed ? ' Z' : '') },
				this.style
			);
			this.shapes.push(s);
			this.setSel([s.id]);
			this.setTool('select');
		});
	}

	/* ---------- export ---------- */
	initSave() {
		(async () => {
			try {
				const c = (window as unknown as { claude?: { use: (n: string) => Promise<Saver> } }).claude;
				if (c) this.dl = await c.use('downloads');
			} catch {
				this.dl = null;
			}
		})();
	}

	fname(ext: string) {
		return `${slug(this.icon.name)}-${slug(this.variant.name)}${ext}`;
	}

	async saveFile(name: string, data: string | Blob) {
		if (this.dl) {
			try {
				await this.dl.save({ filename: name, data });
				this.msg('Saved ' + name);
			} catch (e) {
				const err = e as { code?: string; message?: string };
				this.msg(
					err && err.code === 'declined'
						? 'Save cancelled.'
						: 'Couldn’t save: ' + ((err && err.message) || 'unknown error')
				);
			}
			return;
		}
		try {
			const mime = name.toLowerCase().endsWith('.json')
				? 'application/json;charset=utf-8'
				: name.toLowerCase().endsWith('.svg')
					? 'image/svg+xml;charset=utf-8'
					: 'text/plain;charset=utf-8';
			const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
			const url = URL.createObjectURL(blob);
			const a = document.createElement('a');
			a.href = url;
			a.download = name;
			a.style.display = 'none';
			document.body.appendChild(a);
			a.click();
			a.remove();
			setTimeout(() => URL.revokeObjectURL(url), 10_000);
			this.msg('Saved ' + name);
		} catch {
			this.msg('Saving isn’t available here. Use Copy SVG instead.');
		}
	}

	exportSVG() {
		return this.saveFile(this.fname('.svg'), svgOf(this.variant, this.size, this.grid));
	}

	exportSprite(all: boolean) {
		return all
			? this.saveFile('icons-sprite.svg', sprite(this.icons))
			: this.saveFile(slug(this.icon.name) + '-sprite.svg', sprite([this.icon]));
	}

	async exportPNG() {
		const n = this.size;
		const svg = svgOf(this.variant, n, this.grid).replace(/currentColor/g, this.pngColor);
		try {
			const img = new Image();
			img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
			await img.decode();
			const c = document.createElement('canvas');
			c.width = c.height = n;
			c.getContext('2d')!.drawImage(img, 0, 0, n, n);
			const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
			if (blob) await this.saveFile(this.fname(`-${n}.png`), blob);
		} catch {
			this.msg('Couldn’t render the PNG.');
		}
	}

	async copySVG() {
		try {
			await navigator.clipboard.writeText(this.code);
		} catch {
			const t = document.createElement('textarea');
			t.value = this.code;
			document.body.appendChild(t);
			t.select();
			document.execCommand('copy');
			t.remove();
		}
		this.msg('Copied SVG code.');
	}

	async copyTSX() {
		try {
			await navigator.clipboard.writeText(this.tsx);
		} catch {
			const t = document.createElement('textarea');
			t.value = this.tsx;
			document.body.appendChild(t);
			t.select();
			document.execCommand('copy');
			t.remove();
		}
		this.msg('Copied TSX code.');
	}

	async copySvelte() {
		try {
			await navigator.clipboard.writeText(this.svelte);
		} catch {
			const t = document.createElement('textarea');
			t.value = this.svelte;
			document.body.appendChild(t);
			t.select();
			document.execCommand('copy');
			t.remove();
		}
		this.msg('Copied Svelte component.');
	}

	exportSvelte() {
		return this.saveFile(this.fname('.svelte'), this.svelte);
	}

	exportTSX() {
		return this.saveFile(this.fname('.tsx'), this.tsx);
	}

	private collectionJSON() {
		// Export the in-memory data as-is so malformed legacy data can still be
		// backed up and repaired later instead of being blocked by validation.
		return JSON.stringify(this.icons, null, 2) + '\n';
	}

	exportJSON() {
		return this.saveFile('kata-icons.json', this.collectionJSON());
	}

	async copyJSON() {
		const text = this.collectionJSON();
		try {
			await navigator.clipboard.writeText(text);
		} catch {
			const input = document.createElement('textarea');
			input.value = text;
			document.body.appendChild(input);
			input.select();
			try {
				if (!document.execCommand('copy')) throw new Error('Copy failed');
			} catch {
				this.msg('Couldn’t copy JSON. Use Save as JSON instead.');
				return;
			} finally {
				input.remove();
			}
		}
		this.msg('Copied icons as JSON.');
	}

	importJSONText(text: string) {
		let data: unknown;
		try {
			data = JSON.parse(text);
		} catch {
			throw new Error('That file is not valid JSON.');
		}
		// Accept both our exported icon array and a store/API response containing
		// an `icons` array, so either JSON file can round-trip through the editor.
		const iconData = Array.isArray(data)
			? data
			: data && typeof data === 'object' && 'icons' in data
				? (data as { icons: unknown }).icons
				: data;
		const icons = validateIcons(iconData);
		this.mutate(() => {
			this.icons = icons;
			this.iconId = icons[0].id;
			this.variantId = icons[0].variants[0].id;
			this.sel.clear();
			this.expanded.clear();
			this.edit = null;
		});
		this.size = gridOf(this.icon);
		this.msg(`Imported ${icons.length} ${icons.length === 1 ? 'icon' : 'icons'}.`);
	}
}

export const editor = new Editor();

if (import.meta.hot) import.meta.hot.dispose(() => editor.stopSync());
