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
								d: 'M 10.8 3 L 13.2 3 C 13.8 3 14.1 3.3 14.35 3.9 L 15.1 6.25 L 17.6 5.9 C 18.3 5.8 18.7 6 19.05 6.6 L 20.5 9.1 C 20.85 9.7 20.8 10.1 20.35 10.65 L 19.15 12 L 20.35 13.35 C 20.8 13.9 20.85 14.3 20.5 14.9 L 19.05 17.4 C 18.7 18 18.3 18.2 17.6 18.1 L 15.1 17.75 L 14.35 20.1 C 14.1 20.7 13.8 21 13.2 21 L 10.8 21 C 10.2 21 9.9 20.7 9.65 20.1 L 8.9 17.75 L 6.4 18.1 C 5.7 18.2 5.3 18 4.95 17.4 L 3.5 14.9 C 3.15 14.3 3.2 13.9 3.65 13.35 L 4.85 12 L 3.65 10.65 C 3.2 10.1 3.15 9.7 3.5 9.1 L 4.95 6.6 C 5.3 6 5.7 5.8 6.4 5.9 L 8.9 6.25 L 9.65 3.9 C 9.9 3.3 10.2 3 10.8 3 Z'
							},
							st
						),
						mk('ellipse', { name: 'center', x: 9, y: 9, w: 6, h: 6 }, st)
					]
				}
			]
		},
		{
			id: 'seed-icon-4',
			name: 'home',
			variants: [
				{
					id: 'seed-variant-4',
					name: 'Regular',
					shapes: [
						mk(
							'path',
							{
								name: 'house',
								d: 'M 3 10.5 L 10.65 3.7 C 11.4 3.03 12.6 3.03 13.35 3.7 L 21 10.5 M 5 8.75 L 5 18.5 C 5 20.16 5.84 21 7.5 21 L 16.5 21 C 18.16 21 19 20.16 19 18.5 L 19 8.75'
							},
							st
						),
						mk(
							'path',
							{
								name: 'door',
								d: 'M 9 21 L 9 14.5 C 9 13.67 9.67 13 10.5 13 L 13.5 13 C 14.33 13 15 13.67 15 14.5 L 15 21'
							},
							st
						)
					]
				}
			]
		},
		{
			id: 'seed-icon-5',
			name: 'discover',
			variants: [
				{
					id: 'seed-variant-5',
					name: 'Regular',
					shapes: [
						mk('ellipse', { name: 'compass', x: 3, y: 3, w: 18, h: 18 }, st),
						mk(
							'path',
							{
								name: 'needle',
								d: 'M 15.5 8.5 L 13.5 13.5 L 8.5 15.5 L 10.5 10.5 Z M 10.5 10.5 L 13.5 13.5'
							},
							st
						)
					]
				}
			]
		}
	];
}
