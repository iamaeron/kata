export type ShapeType = 'rect' | 'ellipse' | 'line' | 'path';
export type Cap = 'round' | 'butt' | 'square';
export type FillRule = 'nonzero' | 'evenodd';
export type Tool = 'select' | 'rect' | 'ellipse' | 'line' | 'pen';
export type VariantKind = 'copy' | 'bold' | 'light' | 'filled';

export interface Shape {
	id: string;
	type: ShapeType;
	fill: string;
	stroke: string;
	sw: number;
	cap: Cap;
	fr: FillRule;
	name?: string;
	x?: number;
	y?: number;
	w?: number;
	h?: number;
	rx?: number;
	x1?: number;
	y1?: number;
	x2?: number;
	y2?: number;
	d?: string;
	rad?: Record<number, number>;
	/** Clockwise rotation in degrees, applied about the shape's own center. */
	rot?: number;
}

export interface Variant {
	id: string;
	name: string;
	shapes: Shape[];
}

export interface Icon {
	id: string;
	name: string;
	variants: Variant[];
}

export interface Style {
	fill: string;
	stroke: string;
	sw: number;
	cap: Cap;
}

export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface Seg {
	c: 'M' | 'L' | 'A' | 'Z';
	p?: number[];
	a?: number[];
}

export interface SubPath {
	idx: number[];
	closed: boolean;
}

export interface Corner {
	i: number;
	ux: number;
	uy: number;
	vx: number;
	vy: number;
	cr: number;
	tn: number;
	max: number;
}
