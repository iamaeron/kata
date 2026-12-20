import { validateIcons } from './authoring';
import type { Icon } from './types';

function canonical(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
	if (value && typeof value === 'object')
		return `{${Object.entries(value)
			.filter(([, v]) => v !== undefined)
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
			.join(',')}}`;
	return JSON.stringify(value) ?? 'undefined';
}
function signature(icon: Icon | undefined): string {
	if (!icon) return 'missing';
	try {
		return canonical(validateIcons([{ ...icon, size: icon.size ?? 24 }])[0]);
	} catch {
		return canonical(icon);
	}
}
/** Remote changes are authoritative in every local history state; Undo may only reverse local work. */
export function historyRebaser(before: Icon[], after: Icon[]): (snapshot: string) => string {
	const old = new Map(before.map((i) => [i.id, i])),
		next = new Map(after.map((i) => [i.id, i]));
	const changed = new Set(
		[...new Set([...old.keys(), ...next.keys()])].filter(
			(id) => signature(old.get(id)) !== signature(next.get(id))
		)
	);
	return (snapshot: string) => {
		if (!changed.size) return snapshot;
		const historical = JSON.parse(snapshot) as Icon[];
		const present = new Set(historical.map((i) => i.id));
		const result = historical.flatMap((icon) =>
			changed.has(icon.id) ? (next.has(icon.id) ? [next.get(icon.id)!] : []) : [icon]
		);
		for (const icon of after) if (changed.has(icon.id) && !present.has(icon.id)) result.push(icon);
		return JSON.stringify(result);
	};
}
export function rebaseHistorySnapshot(snapshot: string, before: Icon[], after: Icon[]): string {
	return historyRebaser(before, after)(snapshot);
}
