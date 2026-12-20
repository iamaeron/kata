import type { Icon } from './types';
export type ProjectStoreData = {
	project: { id: string; name: string };
	icons: Icon[];
	revision: string;
	iconRevisions: Record<string, number>;
};
export type McpActivity = { kind: 'create' | 'update' | 'delete'; name?: string; iconId?: string };
export interface McpIconStore {
	readonly endpoint: string;
	load(): Promise<ProjectStoreData>;
	update<T>(
		fn: (icons: Icon[]) => T,
		activity?: McpActivity
	): Promise<{ result: T; data: ProjectStoreData }>;
	writeExport?: (path: string, content: string) => Promise<string>;
}
