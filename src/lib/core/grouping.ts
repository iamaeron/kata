import { centerOf, rotated, uid } from './geometry';
import type { Shape } from './types';

export function groupLayers(shapes: Shape[], ids: string[]): { shapes: Shape[]; group: Shape } {
	const selected = new Set(ids),
		children = shapes.filter((s) => selected.has(s.id));
	if (children.length < 2 || children.length !== selected.size)
		throw new Error('Select at least two layers at the same level to group.');
	const base = children[0];
	const group: Shape = {
		id: uid(),
		type: 'group',
		name: 'Group',
		fill: base.fill !== 'none' ? base.fill : base.stroke,
		stroke: 'none',
		sw: 0,
		cap: base.cap,
		fr: 'evenodd',
		children
	};
	const output: Shape[] = [];
	for (const s of shapes) {
		if (s === base) output.push(group);
		if (!selected.has(s.id)) output.push(s);
	}
	return { shapes: output, group };
}
export function ungroupLayer(shapes: Shape[], id: string): { shapes: Shape[]; children: Shape[] } {
	const index = shapes.findIndex((s) => s.id === id),
		group = shapes[index];
	if (!group || group.type !== 'group') throw new Error('Select a group to ungroup.');
	const pivot = centerOf(group),
		children = (group.children ?? []).map((s) => (group.rot ? rotated(s, group.rot, pivot) : s));
	return { shapes: [...shapes.slice(0, index), ...children, ...shapes.slice(index + 1)], children };
}
