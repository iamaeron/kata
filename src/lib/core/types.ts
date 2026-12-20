export type ShapeType = 'rect' | 'ellipse' | 'line' | 'path' | 'subtract' | 'group';
export type Cap = 'round' | 'butt' | 'square';
export type FillRule = 'nonzero' | 'evenodd';
export type Tool = 'select' | 'rect' | 'ellipse' | 'line' | 'pen';
export type VariantKind = 'copy' | 'bold' | 'light' | 'filled' | 'duotone';

export interface Shape {
	id: string;
	type: ShapeType;
	fill: string;
	stroke: string;
	/** Paint opacity (0..1). Defaults to 1 when omitted. */
	fillOpacity?: number;
	strokeOpacity?: number;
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
	/** Corner curve smoothing (0 = circular arcs, 1 = full continuous squircle). */
	smooth?: number;
	/** Clockwise rotation in degrees, applied about the shape's own center. */
	rot?: number;
	/** For `subtract` layers: children[0] is the base, the rest are cut out of it. */
	children?: Shape[];
}

export interface Variant {
	id: string;
	name: string;
	shapes: Shape[];
}

export interface Icon {
	id: string;
	name: string;
	/** Canvas size in px (16, 24 or 32). Defaults to 24 when omitted. */
	size?: number;
	variants: Variant[];
}

export interface Style {
	fill: string;
	stroke: string;
	fillOpacity: number;
	strokeOpacity: number;
	sw: number;
	cap: Cap;
}

export type ActivityKind = 'create' | 'update' | 'delete';

/** An MCP write shown briefly in the editor as optimistic AI-work feedback. */
export interface ActivityEntry {
	id: string;
	kind: ActivityKind;
	name: string;
	iconId?: string;
	startedAt: number;
	finishedAt?: number;
	failed?: boolean;
}

export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface Seg {
	c: 'M' | 'L' | 'A' | 'C' | 'Z';
	/** End point for M/L/A/C; omitted for Z. */
	p?: number[];
	/** Arc parameters (A) or cubic control points (C). */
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
