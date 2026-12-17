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
		},
		{
			id: 'seed-icon-3',
			name: 'settings',
			variants: [
				{
					id: 'seed-variant-3',
					name: 'Regular',
					shapes: [
						mk(
							'path',
							{
								name: 'gear',
								d: 'M 7.47 4.77 L 8.67 3.32 L 10.87 4.89 L 12 4.8 L 13.13 4.89 L 15.33 3.32 L 17.85 4.77 L 17.6 7.47 L 18.24 8.4 L 18.72 9.42 L 21.19 10.55 L 21.19 13.45 L 18.72 14.58 L 18.24 15.6 L 17.6 16.53 L 17.85 19.23 L 15.33 20.68 L 13.13 19.11 L 12 19.2 L 10.87 19.11 L 8.67 20.68 L 6.15 19.23 L 6.4 16.53 L 5.76 15.6 L 5.28 14.58 L 2.81 13.45 L 2.81 10.55 L 5.28 9.42 L 5.76 8.4 L 6.4 7.47 L 6.15 4.77 L 7.47 4.77 Z'
							},
							st
						),
						mk('ellipse', { name: 'center', x: 9.2, y: 9.2, w: 5.6, h: 5.6 }, st)
					]
				}
			]
		}
	];
}
