import { mk, ST } from './geometry';
import type { Icon } from './types';

export function seed(): Icon[] {
	const st = ST();
	return [
		{
			id: 'seed-icon-1',
			name: 'search',
			variants: [
				{
					id: 'seed-variant-1',
					name: 'Regular',
					shapes: [
						mk('ellipse', { x: 3.5, y: 3.5, w: 13, h: 13 }, st),
						mk('line', { x1: 15.5, y1: 15.5, x2: 20.5, y2: 20.5 }, st)
					]
				}
			]
		},
		{
			id: 'seed-icon-2',
			name: 'add-circle',
			variants: [
				{
					id: 'seed-variant-2',
					name: 'Regular',
					shapes: [
						mk('ellipse', { x: 3, y: 3, w: 18, h: 18 }, st),
						mk('line', { x1: 12, y1: 8, x2: 12, y2: 16 }, st),
						mk('line', { x1: 8, y1: 12, x2: 16, y2: 12 }, st)
					]
				}
			]
		}
	];
}
