import { randomUUID } from 'node:crypto';
import { isHttpError } from '@sveltejs/kit';
import { readProject, saveChanges, startMcpActivity, finishMcpActivity } from '../projects';
import type { McpIconStore, ProjectStoreData, McpActivity } from '../../core/mcp-types';
import type { Icon } from '../../core/types';
import { validateIcons } from '../../core/authoring';

async function projectRequest<T>(work: () => Promise<T>): Promise<T> {
	try {
		return await work();
	} catch (error) {
		if (isHttpError(error)) throw new Error(error.body.message);
		throw new Error(
			'Kata could not confirm the project request. Read the project before repeating a mutation.'
		);
	}
}
export function projectMcpStore(projectId: string, keyId: string): McpIconStore {
	const actor = { keyId };
	const load = async (): Promise<ProjectStoreData> => {
		const snapshot = await projectRequest(() => readProject(projectId, actor));
		if (!('icons' in snapshot)) throw new Error('Invalid project response.');
		return snapshot;
	};
	return {
		endpoint: `/api/projects/${encodeURIComponent(projectId)}`,
		load,
		async update<T>(fn: (icons: Icon[]) => T, activity?: McpActivity) {
			const before = await load();
			const referenced = before.icons.find(
				(icon) =>
					icon.id === activity?.iconId || icon.id === activity?.name || icon.name === activity?.name
			);
			const activityId = activity
				? await startMcpActivity(projectId, actor, {
						kind: activity.kind,
						name: referenced?.name ?? activity.name ?? 'Icon',
						iconId: referenced?.id ?? activity.iconId
					})
				: undefined;
			let changedIcon: Icon | undefined;
			try {
				const working = structuredClone(before.icons);
				const result = fn(working);
				const after = working.length ? validateIcons(working) : [];
				const old = new Map(
					(before.icons.length ? validateIcons(before.icons) : []).map((icon) => [icon.id, icon])
				);
				const next = new Map(after.map((icon) => [icon.id, icon]));
				const changes = [...new Set([...old.keys(), ...next.keys()])]
					.filter((id) => JSON.stringify(old.get(id)) !== JSON.stringify(next.get(id)))
					.map((id) => ({
						iconId: id,
						expectedRevision: old.has(id) ? before.iconRevisions[id] : null,
						data: next.get(id) ?? null
					}));
				changedIcon = changes.find((change) => change.data)?.data ?? undefined;
				if (!changes.length) {
					if (activityId)
						await finishMcpActivity(projectId, actor, activityId, { iconId: referenced?.id });
					return { result, data: before };
				}
				const saved = await projectRequest(() =>
					saveChanges(projectId, actor, { operationId: randomUUID(), changes })
				);
				if (saved.conflicts.length)
					throw new Error(
						`The concurrent edit was preserved. Conflict icon IDs: ${saved.conflicts.join(', ')}. Do not repeat the mutation; inspect both versions with list_icons/get_icon.`
					);
				if (activityId)
					await finishMcpActivity(projectId, actor, activityId, {
						iconId: changedIcon?.id,
						name: changedIcon?.name
					}).catch(() => {});
				return { result, data: saved };
			} catch (error) {
				if (activityId)
					await finishMcpActivity(projectId, actor, activityId, { failed: true }).catch(() => {});
				throw error;
			}
		}
	};
}
