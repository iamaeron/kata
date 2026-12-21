import { ApiError, apiRequest } from '@/api-client';
import type { QueryClient } from '@tanstack/svelte-query';
import type { Icon } from '@/core/types';

export type ProjectSummary = {
	id: string;
	name: string;
	isDefault: boolean;
	revision: number;
	updatedAt: string | Date;
};
export type KeyInfo = {
	id: string;
	name: string;
	prefix: string;
	expiresAt: string;
	revokedAt: string | null;
};
export const projectKeys = {
	all: (userId: string) => ['users', userId, 'projects'] as const,
	list: (userId: string) => [...projectKeys.all(userId), 'list'] as const,
	access: (userId: string, projectId: string) =>
		[...projectKeys.all(userId), projectId, 'keys'] as const
};
export const queryRetry = (failureCount: number, error: Error) =>
	!(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 1;

export function projectsQuery(userId: string) {
	return {
		queryKey: projectKeys.list(userId),
		queryFn: async ({ signal }: { signal: AbortSignal }) =>
			(await apiRequest<{ projects: ProjectSummary[] }>('/api/projects', { signal })).projects,
		staleTime: 60_000,
		gcTime: 10 * 60_000,
		retry: queryRetry,
		refetchOnWindowFocus: false
	};
}
export function accessKeysQuery(userId: string, projectId: string) {
	return {
		queryKey: projectKeys.access(userId, projectId),
		queryFn: async ({ signal }: { signal: AbortSignal }) =>
			(
				await apiRequest<{ keys: KeyInfo[] }>(
					`/api/projects/${encodeURIComponent(projectId)}/keys`,
					{ signal }
				)
			).keys,
		staleTime: 60_000,
		gcTime: 10 * 60_000,
		retry: queryRetry,
		refetchOnWindowFocus: false
	};
}

// Only mark project metadata stale. Editor snapshots and pending icon saves
// remain owned by ProjectWorkspace's revision/conflict handling.
export const refreshProjects = (client: QueryClient, userId: string) =>
	client.invalidateQueries({ queryKey: projectKeys.list(userId) });

export const createProjectRequest = (name: string) =>
	apiRequest<{ project: ProjectSummary }>('/api/projects', {
		method: 'POST',
		body: JSON.stringify({ name })
	});
export const deleteProjectRequest = (id: string) =>
	apiRequest(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
export type ImportProjectInput = {
	operationId: string;
	icons: Icon[];
	projectId?: string;
	name?: string;
};
export const importProjectRequest = (input: ImportProjectInput) =>
	apiRequest<{ projectId: string }>('/api/projects/import', {
		method: 'POST',
		body: JSON.stringify(input)
	});
