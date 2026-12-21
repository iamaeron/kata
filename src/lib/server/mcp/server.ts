import { groupLayers, ungroupLayer } from '../../core/grouping';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import {
	boundsWarnings,
	collectShapeIds,
	findIconRef,
	findVariantRef,
	normalizeShapeInputs,
	variantFromKind
} from '../../core/authoring';
import { gridOf, moved, scaledBy, sprite, svgOf, svelteOf, tsxOf, uid } from '../../core/geometry';
import type { Icon, Shape, Variant, VariantKind } from '../../core/types';
import type { McpIconStore, McpActivity } from '../../core/mcp-types';

type Args = Record<string, unknown>;
type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

function argsObject(v: unknown): Args {
	if (v === undefined || v === null) return {};
	if (!isRec(v)) throw new Error('Tool arguments must be a JSON object.');
	return v;
}

function reqStr(args: Args, key: string): string {
	const v = args[key];
	if (typeof v !== 'string' || !v.trim()) throw new Error(`${key}: required non-empty string`);
	return v;
}

function optStr(args: Args, key: string): string | undefined {
	const v = args[key];
	if (v === undefined || v === null) return undefined;
	if (typeof v !== 'string') throw new Error(`${key}: must be a string`);
	return v;
}

function optNum(args: Args, key: string): number | undefined {
	const v = args[key];
	if (v === undefined || v === null) return undefined;
	if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${key}: must be a number`);
	return v;
}

function optBool(args: Args, key: string, fallback = false): boolean {
	const v = args[key];
	if (v === undefined || v === null) return fallback;
	if (typeof v !== 'boolean') throw new Error(`${key}: must be true or false`);
	return v;
}

function uniqueVariantName(icon: Icon, base: string): string {
	const taken = new Set(icon.variants.map((v) => v.name.toLowerCase()));
	if (!taken.has(base.toLowerCase())) return base;
	let n = 2;
	while (taken.has(`${base} ${n}`.toLowerCase())) n++;
	return `${base} ${n}`;
}

function findShapeIn(shapes: Shape[], id: string): Shape | undefined {
	for (const s of shapes) {
		if (s.id === id) return s;
		if (s.children) {
			const hit = findShapeIn(s.children, id);
			if (hit) return hit;
		}
	}
	return undefined;
}

function replaceShapeIn(shapes: Shape[], next: Shape): boolean {
	for (let i = 0; i < shapes.length; i++) {
		if (shapes[i].id === next.id) {
			shapes[i] = next;
			return true;
		}
		if (shapes[i].children && replaceShapeIn(shapes[i].children!, next)) return true;
	}
	return false;
}

function removeShapeFrom(shapes: Shape[], id: string): { shapes: Shape[]; removed: boolean } {
	const out: Shape[] = [];
	let removed = false;
	for (const s of shapes) {
		if (s.id === id) {
			removed = true;
			continue;
		}
		if (s.children) {
			const res = removeShapeFrom(s.children, id);
			if (res.removed) {
				removed = true;
				if (s.type === 'group' && !res.shapes.length) continue;
				if (s.type === 'subtract' && res.shapes.length < 2) {
					if (res.shapes.length === 1) out.push(res.shapes[0]);
					continue;
				}
				out.push({ ...s, children: res.shapes });
				continue;
			}
		}
		out.push(s);
	}
	return { shapes: out, removed };
}

function summarize(icon: Icon) {
	return {
		id: icon.id,
		name: icon.name,
		size: gridOf(icon),
		variants: icon.variants.map((v) => ({
			id: v.id,
			name: v.name,
			shapeCount: v.shapes.length
		}))
	};
}

function renderPayload(icon: Icon, variant: Variant) {
	const g = gridOf(icon);
	return {
		iconId: icon.id,
		iconName: icon.name,
		size: g,
		variantId: variant.id,
		variantName: variant.name,
		svg: svgOf(variant, g, g),
		warnings: boundsWarnings(icon, variant).map((w) => w.message)
	};
}

function iconPayload(icon: Icon, variant?: Variant) {
	const v = variant ?? icon.variants[0];
	return {
		icon,
		activeVariant: v.id,
		...renderPayload(icon, v)
	};
}

function buildVariants(args: Args): Variant[] {
	const seen = new Set<string>();
	if (args.variants !== undefined) {
		if (!Array.isArray(args.variants) || !args.variants.length)
			throw new Error('variants: must be a non-empty array');
		const names = new Set<string>();
		return args.variants.map((raw, i) => {
			if (!isRec(raw)) throw new Error(`variants[${i}]: must be an object`);
			const shapes = normalizeShapeInputs(raw.shapes ?? [], `variants[${i}].shapes`, seen);
			let name =
				typeof raw.name === 'string' && raw.name.trim()
					? raw.name.trim()
					: i === 0
						? 'Regular'
						: `Variant ${i + 1}`;
			if (names.has(name.toLowerCase())) {
				let n = 2;
				while (names.has(`${name} ${n}`.toLowerCase())) n++;
				name = `${name} ${n}`;
			}
			names.add(name.toLowerCase());
			return { id: uid(), name, shapes };
		});
	}
	const shapes = normalizeShapeInputs(args.shapes ?? [], 'shapes', seen);
	const name = optStr(args, 'variantName')?.trim() || 'Regular';
	return [{ id: uid(), name, shapes }];
}

const COMMON_SCHEMA_PROPS = {
	id: { type: 'string', description: 'Optional stable shape id (generated when omitted).' },
	name: { type: 'string', description: 'Optional layer name.' },
	fill: {
		type: 'string',
		description: 'Fill color (CSS value) or "none". Defaults to "none".'
	},
	stroke: {
		type: 'string',
		description: 'Stroke color (CSS value) or "none". Defaults to "currentColor".'
	},
	fillOpacity: { type: 'number', minimum: 0, maximum: 1, description: 'Fill opacity 0..1.' },
	strokeOpacity: { type: 'number', minimum: 0, maximum: 1, description: 'Stroke opacity 0..1.' },
	sw: { type: 'number', minimum: 0, description: 'Stroke width. Defaults to 2.' },
	cap: {
		type: 'string',
		enum: ['round', 'butt', 'square'],
		description: 'Line cap / join style. Defaults to "round".'
	},
	fr: {
		type: 'string',
		enum: ['nonzero', 'evenodd'],
		description: 'Fill rule. Defaults to "nonzero" ("evenodd" for subtract).'
	},
	rot: {
		type: 'number',
		description: 'Clockwise rotation in degrees around the shape center. Defaults to 0.'
	}
};

const SHAPE_DEFS = {
	shape: {
		type: 'object',
		description:
			'A vector shape. rect/ellipse use x,y,w,h; line uses x1,y1,x2,y2; path uses uppercase absolute SVG path data d (M/L/A/C/Z); group preserves editable children; subtract combines children (children[0] is the base, the rest are cut out).',
		required: ['type'],
		properties: {
			type: { type: 'string', enum: ['rect', 'ellipse', 'line', 'path', 'subtract', 'group'] },
			...COMMON_SCHEMA_PROPS,
			x: { type: 'number', description: 'Left edge (rect/ellipse).' },
			y: { type: 'number', description: 'Top edge (rect/ellipse).' },
			w: {
				type: 'number',
				description:
					'Width: > 0 for rectangles, >= 0 for ellipses. Use w=0 and h=0 for a stroke-sized dot.'
			},
			h: {
				type: 'number',
				description:
					'Height: > 0 for rectangles, >= 0 for ellipses. Use w=0 and h=0 for a stroke-sized dot.'
			},
			rx: {
				type: 'number',
				minimum: 0,
				description: 'Corner radius (rect or final subtract boundary).'
			},
			smooth: {
				type: 'number',
				minimum: 0,
				maximum: 1,
				description: 'Corner smoothing for rounded path corners (0 = arcs, 1 = squircle).'
			},
			x1: { type: 'number', description: 'Start x (line).' },
			y1: { type: 'number', description: 'Start y (line).' },
			x2: { type: 'number', description: 'End x (line).' },
			y2: { type: 'number', description: 'End y (line).' },
			d: {
				type: 'string',
				description:
					'Absolute SVG path data with uppercase M, L, A, C, Z commands only, starting with M. Example: "M 5 12 L 10 17 L 19 7".'
			},
			rad: {
				type: 'object',
				description: 'Map of path point index to corner radius, e.g. {"0": 2}.',
				additionalProperties: { type: 'number', minimum: 0 }
			},
			children: {
				type: 'array',
				minItems: 1,
				description:
					'Group children or subtract children: first is the base shape, the rest are cut out of it.',
				items: { $ref: '#/$defs/shape' }
			}
		}
	}
};

const ICON_REF_PROP = {
	icon: {
		type: 'string',
		description: 'Icon id or unique icon name.'
	}
};

const VARIANT_REF_PROP = {
	variant: {
		type: 'string',
		description: 'Variant id or name. Defaults to the icon’s first variant.'
	}
};

const PATCH_SCHEMA = {
	type: 'object',
	description:
		'Fields to change on the shape. Include dx/dy to translate it; all other fields replace those properties.',
	properties: {
		name: { type: 'string' },
		fill: { type: 'string' },
		stroke: { type: 'string' },
		fillOpacity: { type: 'number', minimum: 0, maximum: 1 },
		strokeOpacity: { type: 'number', minimum: 0, maximum: 1 },
		sw: { type: 'number', minimum: 0 },
		cap: { type: 'string', enum: ['round', 'butt', 'square'] },
		fr: { type: 'string', enum: ['nonzero', 'evenodd'] },
		rot: { type: 'number' },
		x: { type: 'number' },
		y: { type: 'number' },
		w: { type: 'number' },
		h: { type: 'number' },
		rx: { type: 'number', minimum: 0 },
		x1: { type: 'number' },
		y1: { type: 'number' },
		x2: { type: 'number' },
		y2: { type: 'number' },
		d: { type: 'string', description: 'Absolute uppercase SVG path data.' },
		smooth: { type: 'number', minimum: 0, maximum: 1 },
		rad: {
			type: 'object',
			additionalProperties: { type: 'number', minimum: 0 }
		},
		dx: { type: 'number', description: 'Translate shape horizontally by this amount.' },
		dy: { type: 'number', description: 'Translate shape vertically by this amount.' }
	}
};

const TOOLS = [
	{
		name: 'list_icons',
		description:
			'List every icon in the Kata icon store with its id, name, canvas size and variants. Call this first to discover existing icons.',
		inputSchema: { type: 'object', properties: {}, additionalProperties: false },
		annotations: { title: 'List icons', readOnlyHint: true }
	},
	{
		name: 'get_icon',
		description:
			'Get the full JSON definition, rendered SVG and out-of-bounds warnings for one icon (optionally a specific variant).',
		inputSchema: {
			type: 'object',
			properties: {
				...ICON_REF_PROP,
				...VARIANT_REF_PROP
			},
			required: ['icon'],
			additionalProperties: false
		},
		annotations: { title: 'Get icon', readOnlyHint: true }
	},
	{
		name: 'create_icon',
		description:
			'Create a new icon from shapes, or overwrite an existing icon with the same name when overwrite is true. Returns the created icon, rendered SVG and bounds warnings. Coordinates are in a 0..size viewBox (default 24×24); icons use a 2px stroke by default. Use rect/ellipse/line/path/subtract shapes. Path data must use absolute uppercase M/L/A/C/Z commands. For a circle use ellipse x=cx-r, y=cy-r, w=h=2r.',
		inputSchema: {
			type: 'object',
			$defs: SHAPE_DEFS,
			properties: {
				name: { type: 'string', description: 'Icon name, e.g. "home" or "arrow-up".' },
				size: {
					type: 'number',
					enum: [16, 24, 32],
					description: 'Canvas grid size. Defaults to 24.'
				},
				variantName: {
					type: 'string',
					description: 'Name for the initial variant. Defaults to "Regular".'
				},
				shapes: {
					type: 'array',
					description: 'Shapes drawn in paint order (first = bottom, last = top).',
					items: { $ref: '#/$defs/shape' }
				},
				variants: {
					type: 'array',
					description:
						'Optional multiple variants to create at once (ignores shapes/variantName when provided).',
					items: {
						type: 'object',
						properties: {
							name: { type: 'string' },
							shapes: {
								type: 'array',
								items: { $ref: '#/$defs/shape' }
							}
						},
						required: ['shapes']
					}
				},
				overwrite: {
					type: 'boolean',
					description: 'Replace an existing icon with the same name instead of failing.'
				}
			},
			required: ['name'],
			additionalProperties: false
		},
		annotations: { title: 'Create icon' }
	},
	{
		name: 'update_icon',
		description:
			'Rename an icon or change its canvas size (16, 24 or 32). Resizing scales all shapes proportionally, including strokes and radii.',
		inputSchema: {
			type: 'object',
			properties: {
				...ICON_REF_PROP,
				name: { type: 'string', description: 'New icon name.' },
				size: { type: 'number', enum: [16, 24, 32], description: 'New canvas size.' }
			},
			required: ['icon'],
			additionalProperties: false
		},
		annotations: { title: 'Update icon' }
	},
	{
		name: 'delete_icon',
		description: 'Delete an icon from the connected project.',
		inputSchema: {
			type: 'object',
			properties: { ...ICON_REF_PROP },
			required: ['icon'],
			additionalProperties: false
		},
		annotations: { title: 'Delete icon', destructiveHint: true }
	},
	{
		name: 'set_shapes',
		description:
			'Replace or append shapes on a variant. This is the main drawing tool: on an existing icon, call get_icon first, then set_shapes with the full new shape list (or mode="append" to add shapes). Shape ids are preserved if you pass them back; omitted ids are generated.',
		inputSchema: {
			type: 'object',
			$defs: SHAPE_DEFS,
			properties: {
				...ICON_REF_PROP,
				...VARIANT_REF_PROP,
				shapes: {
					type: 'array',
					items: { $ref: '#/$defs/shape' }
				},
				mode: {
					type: 'string',
					enum: ['replace', 'append'],
					description: 'replace (default) replaces all shapes; append adds them on top.'
				}
			},
			required: ['icon', 'shapes'],
			additionalProperties: false
		},
		annotations: { title: 'Set shapes' }
	},
	{
		name: 'group_shapes',
		description:
			'Group at least two top-level shapes, preserving child ids and stack order. Groups can be used as bases or cutters in subtract shapes.',
		inputSchema: {
			type: 'object',
			properties: {
				...ICON_REF_PROP,
				...VARIANT_REF_PROP,
				shapeIds: { type: 'array', items: { type: 'string' }, minItems: 2 },
				name: { type: 'string' }
			},
			required: ['icon', 'shapeIds'],
			additionalProperties: false
		}
	},
	{
		name: 'ungroup_shape',
		description: 'Ungroup a top-level group without losing its children.',
		inputSchema: {
			type: 'object',
			properties: { ...ICON_REF_PROP, ...VARIANT_REF_PROP, shapeId: { type: 'string' } },
			required: ['icon', 'shapeId'],
			additionalProperties: false
		}
	},

	{
		name: 'update_shape',
		description:
			'Patch a single shape by id inside a variant. Use dx/dy to nudge it, or set geometry/style fields such as x, y, w, h, d, fill, stroke, sw, rot. Returns the updated icon and SVG.',
		inputSchema: {
			type: 'object',
			properties: {
				...ICON_REF_PROP,
				...VARIANT_REF_PROP,
				shapeId: { type: 'string', description: 'Id of the shape to update.' },
				patch: PATCH_SCHEMA
			},
			required: ['icon', 'shapeId', 'patch'],
			additionalProperties: false
		},
		annotations: { title: 'Update shape' }
	},
	{
		name: 'delete_shape',
		description:
			'Delete a shape by id from a variant. Subtracts with fewer than two children collapse into their remaining child.',
		inputSchema: {
			type: 'object',
			properties: {
				...ICON_REF_PROP,
				...VARIANT_REF_PROP,
				shapeId: { type: 'string', description: 'Id of the shape to delete.' }
			},
			required: ['icon', 'shapeId'],
			additionalProperties: false
		},
		annotations: { title: 'Delete shape', destructiveHint: true }
	},
	{
		name: 'add_variant',
		description:
			'Add a variant derived from an existing variant. Kinds: copy, bold (thicker stroke), light (thin stroke), filled (closed shapes get a solid fill), duotone (closed shapes get a 20% fill).',
		inputSchema: {
			type: 'object',
			properties: {
				...ICON_REF_PROP,
				kind: {
					type: 'string',
					enum: ['copy', 'bold', 'light', 'filled', 'duotone'],
					description: 'Variant transformation.'
				},
				fromVariant: {
					type: 'string',
					description: 'Source variant id or name. Defaults to the first variant.'
				},
				name: { type: 'string', description: 'Optional name for the new variant.' }
			},
			required: ['icon', 'kind'],
			additionalProperties: false
		},
		annotations: { title: 'Add variant' }
	},
	{
		name: 'rename_variant',
		description: 'Rename a variant of an icon.',
		inputSchema: {
			type: 'object',
			properties: {
				...ICON_REF_PROP,
				...VARIANT_REF_PROP,
				name: { type: 'string', description: 'New variant name.' }
			},
			required: ['icon', 'variant', 'name'],
			additionalProperties: false
		},
		annotations: { title: 'Rename variant' }
	},
	{
		name: 'delete_variant',
		description: 'Delete a variant from an icon. At least one variant must remain.',
		inputSchema: {
			type: 'object',
			properties: {
				...ICON_REF_PROP,
				...VARIANT_REF_PROP
			},
			required: ['icon', 'variant'],
			additionalProperties: false
		},
		annotations: { title: 'Delete variant', destructiveHint: true }
	},
	{
		name: 'export_icon',
		description:
			'Render an icon variant as SVG, Svelte or React TSX. Returns the code, and optionally writes it to outputPath (relative to KATA_WORKSPACE or the current directory).',
		inputSchema: {
			type: 'object',
			properties: {
				...ICON_REF_PROP,
				...VARIANT_REF_PROP,
				format: {
					type: 'string',
					enum: ['svg', 'svelte', 'tsx'],
					description: 'Output format. Defaults to "svg".'
				},
				size: {
					type: 'number',
					description:
						'Exported width/height in px (1..2048). Defaults to the icon canvas size; viewBox stays canvas size.'
				},
				outputPath: {
					type: 'string',
					description: 'Optional file path to write the exported code to.'
				}
			},
			required: ['icon'],
			additionalProperties: false
		},
		annotations: { title: 'Export icon', readOnlyHint: true }
	},
	{
		name: 'export_sprite',
		description:
			'Export an SVG symbol sprite containing all variants of one icon, or all icons when icon is omitted. Optionally writes to outputPath.',
		inputSchema: {
			type: 'object',
			properties: {
				icon: { type: 'string', description: 'Optional icon id or name; omit for every icon.' },
				outputPath: {
					type: 'string',
					description: 'Optional file path to write the sprite SVG to.'
				}
			},
			additionalProperties: false
		},
		annotations: { title: 'Export sprite', readOnlyHint: true }
	}
] as const;

async function handleTool(name: string, args: Args, store: McpIconStore): Promise<unknown> {
	const loadStore = () => store.load();
	const getStorePath = () => store.endpoint;
	const updateStore = <T>(fn: (icons: Icon[]) => T, activity?: McpActivity) =>
		store.update(fn, activity);
	if (args.outputPath !== undefined && !store.writeExport)
		throw new Error('Hosted exports return code only. outputPath is not supported.');
	switch (name) {
		case 'list_icons': {
			const data = await loadStore();
			return {
				store: getStorePath(),
				project: data.project,
				icons: data.icons.map(summarize)
			};
		}
		case 'get_icon': {
			const data = await loadStore();
			const icon = findIconRef(data.icons, reqStr(args, 'icon'));
			const variant = findVariantRef(icon, optStr(args, 'variant'));
			return {
				store: getStorePath(),
				project: data.project,
				...iconPayload(icon, variant)
			};
		}
		case 'create_icon': {
			const name = reqStr(args, 'name').trim();
			const size = optNum(args, 'size') ?? 24;
			if (![16, 24, 32].includes(size)) throw new Error('size: must be 16, 24 or 32');
			const overwrite = optBool(args, 'overwrite');
			const variants = buildVariants(args);
			const seenNames = new Set<string>();
			for (const v of variants) {
				let n = v.name;
				if (seenNames.has(n.toLowerCase())) {
					let k = 2;
					while (seenNames.has(`${n} ${k}`.toLowerCase())) k++;
					n = `${n} ${k}`;
				}
				v.name = n;
				seenNames.add(n.toLowerCase());
			}
			const { result } = await updateStore(
				(icons) => {
					const idx = icons.findIndex((i) => i.name.toLowerCase() === name.toLowerCase());
					if (idx >= 0 && !overwrite)
						throw new Error(
							`Icon "${icons[idx].name}" already exists (id ${icons[idx].id}). Use overwrite: true to replace it, or update_icon/set_shapes to edit it.`
						);
					if (idx >= 0) {
						const existing = icons[idx];
						existing.name = name;
						existing.size = size;
						existing.variants = variants;
						return existing;
					}
					const icon: Icon = { id: uid(), name, size, variants };
					icons.push(icon);
					return icon;
				},
				{ kind: 'create', name }
			);
			return iconPayload(result, result.variants[0]);
		}
		case 'update_icon': {
			const ref = reqStr(args, 'icon');
			const newName = optStr(args, 'name')?.trim();
			const newSize = optNum(args, 'size');
			if (newName === undefined && newSize === undefined)
				throw new Error('Provide at least one of name or size.');
			if (newName !== undefined && !newName) throw new Error('name: cannot be empty');
			if (newSize !== undefined && ![16, 24, 32].includes(newSize))
				throw new Error('size: must be 16, 24 or 32');
			const { result } = await updateStore(
				(icons) => {
					const icon = findIconRef(icons, ref);
					if (newName !== undefined) {
						const clash = icons.find(
							(i) => i.id !== icon.id && i.name.toLowerCase() === newName.toLowerCase()
						);
						if (clash)
							throw new Error(`Another icon is already named "${clash.name}" (id ${clash.id}).`);
						icon.name = newName;
					}
					if (newSize !== undefined && newSize !== gridOf(icon)) {
						const k = newSize / gridOf(icon);
						icon.variants.forEach((v) => {
							v.shapes = v.shapes.map((s) => scaledBy(s, k));
						});
						icon.size = newSize;
					}
					return icon;
				},
				{ kind: 'update', name: newName ?? ref }
			);
			return iconPayload(result, result.variants[0]);
		}
		case 'delete_icon': {
			const ref = reqStr(args, 'icon');
			const { result } = await updateStore(
				(icons) => {
					const icon = findIconRef(icons, ref);
					const idx = icons.findIndex((i) => i.id === icon.id);
					icons.splice(idx, 1);
					return { deletedId: icon.id, deletedName: icon.name, icons: icons.map(summarize) };
				},
				{ kind: 'delete', name: ref }
			);
			return result;
		}
		case 'set_shapes': {
			const ref = reqStr(args, 'icon');
			const variantRef = optStr(args, 'variant');
			const mode = optStr(args, 'mode') ?? 'replace';
			if (mode !== 'replace' && mode !== 'append')
				throw new Error('mode: must be "replace" or "append"');
			const { result } = await updateStore(
				(icons) => {
					const icon = findIconRef(icons, ref);
					const variant = findVariantRef(icon, variantRef);
					const seen = mode === 'append' ? collectShapeIds(variant.shapes) : new Set<string>();
					const next = normalizeShapeInputs(args.shapes, 'shapes', seen);
					variant.shapes = mode === 'append' ? [...variant.shapes, ...next] : next;
					return iconPayload(icon, variant);
				},
				{ kind: 'update', name: ref }
			);
			return result;
		}
		case 'group_shapes':
		case 'ungroup_shape': {
			const ref = reqStr(args, 'icon');
			const { result } = await updateStore(
				(icons) => {
					const icon = findIconRef(icons, ref),
						variant = findVariantRef(icon, optStr(args, 'variant'));
					if (name === 'group_shapes') {
						if (
							!Array.isArray(args.shapeIds) ||
							!args.shapeIds.every((id) => typeof id === 'string')
						)
							throw new Error('shapeIds: expected layer ids');
						const grouped = groupLayers(variant.shapes, args.shapeIds as string[]);
						if (args.name !== undefined) grouped.group.name = reqStr(args, 'name');
						variant.shapes = grouped.shapes;
						return { ...iconPayload(icon, variant), groupId: grouped.group.id };
					}
					const ungrouped = ungroupLayer(variant.shapes, reqStr(args, 'shapeId'));
					variant.shapes = ungrouped.shapes;
					return iconPayload(icon, variant);
				},
				{ kind: 'update', name: ref }
			);
			return result;
		}

		case 'update_shape': {
			const ref = reqStr(args, 'icon');
			const variantRef = optStr(args, 'variant');
			const shapeId = reqStr(args, 'shapeId');
			const rawPatch = args.patch;
			if (!isRec(rawPatch)) throw new Error('patch: required object');
			const patch: Rec = { ...rawPatch };
			if ('id' in patch) throw new Error('patch.id cannot be changed.');
			const dx = optNum(patch, 'dx') ?? 0;
			const dy = optNum(patch, 'dy') ?? 0;
			delete patch.dx;
			delete patch.dy;
			const { result } = await updateStore(
				(icons) => {
					const icon = findIconRef(icons, ref);
					const variant = findVariantRef(icon, variantRef);
					const existing = findShapeIn(variant.shapes, shapeId);
					if (!existing)
						throw new Error(`Shape "${shapeId}" was not found in variant "${variant.name}".`);
					let candidate = (dx || dy ? moved(existing, dx, dy) : existing) as unknown as Rec;
					candidate = { ...candidate, ...patch };
					const next = normalizeShapeInputs([candidate], 'patch')[0];
					replaceShapeIn(variant.shapes, next);
					return iconPayload(icon, variant);
				},
				{ kind: 'update', name: ref }
			);
			return result;
		}
		case 'delete_shape': {
			const ref = reqStr(args, 'icon');
			const variantRef = optStr(args, 'variant');
			const shapeId = reqStr(args, 'shapeId');
			const { result } = await updateStore(
				(icons) => {
					const icon = findIconRef(icons, ref);
					const variant = findVariantRef(icon, variantRef);
					const res = removeShapeFrom(variant.shapes, shapeId);
					if (!res.removed)
						throw new Error(`Shape "${shapeId}" was not found in variant "${variant.name}".`);
					variant.shapes = res.shapes;
					return iconPayload(icon, variant);
				},
				{ kind: 'update', name: ref }
			);
			return result;
		}
		case 'add_variant': {
			const ref = reqStr(args, 'icon');
			const kind = reqStr(args, 'kind');
			if (!['copy', 'bold', 'light', 'filled', 'duotone'].includes(kind))
				throw new Error('kind: must be one of copy, bold, light, filled, duotone');
			const fromVariant = optStr(args, 'fromVariant');
			const explicitName = optStr(args, 'name')?.trim();
			const { result } = await updateStore(
				(icons) => {
					const icon = findIconRef(icons, ref);
					const source = findVariantRef(icon, fromVariant);
					if (
						explicitName &&
						icon.variants.some((v) => v.name.toLowerCase() === explicitName.toLowerCase())
					)
						throw new Error(`Variant "${explicitName}" already exists on "${icon.name}".`);
					const generated =
						explicitName ||
						(kind === 'copy' ? source.name + ' copy' : kind[0].toUpperCase() + kind.slice(1));
					const variantName = explicitName || uniqueVariantName(icon, generated);
					const variant = variantFromKind(source, kind as VariantKind, gridOf(icon), variantName);
					icon.variants.push(variant);
					return iconPayload(icon, variant);
				},
				{ kind: 'update', name: ref }
			);
			return result;
		}
		case 'rename_variant': {
			const ref = reqStr(args, 'icon');
			const variantRef = reqStr(args, 'variant');
			const newName = reqStr(args, 'name').trim();
			const { result } = await updateStore(
				(icons) => {
					const icon = findIconRef(icons, ref);
					const variant = findVariantRef(icon, variantRef);
					if (
						icon.variants.some(
							(v) => v.id !== variant.id && v.name.toLowerCase() === newName.toLowerCase()
						)
					)
						throw new Error(`Variant "${newName}" already exists on "${icon.name}".`);
					variant.name = newName;
					return iconPayload(icon, variant);
				},
				{ kind: 'update', name: ref }
			);
			return result;
		}
		case 'delete_variant': {
			const ref = reqStr(args, 'icon');
			const variantRef = reqStr(args, 'variant');
			const { result } = await updateStore(
				(icons) => {
					const icon = findIconRef(icons, ref);
					const variant = findVariantRef(icon, variantRef);
					if (icon.variants.length <= 1) throw new Error('An icon needs at least one variant.');
					const idx = icon.variants.findIndex((v) => v.id === variant.id);
					icon.variants.splice(idx, 1);
					return iconPayload(icon, icon.variants[0]);
				},
				{ kind: 'update', name: ref }
			);
			return result;
		}
		case 'export_icon': {
			const data = await loadStore();
			const icon = findIconRef(data.icons, reqStr(args, 'icon'));
			const variant = findVariantRef(icon, optStr(args, 'variant'));
			const format = optStr(args, 'format') ?? 'svg';
			if (!['svg', 'svelte', 'tsx'].includes(format))
				throw new Error('format: must be svg, svelte or tsx');
			const grid = gridOf(icon);
			const size = optNum(args, 'size') ?? grid;
			if (!Number.isInteger(size) || size < 1 || size > 2048)
				throw new Error('size: must be an integer between 1 and 2048');
			const content =
				format === 'svg'
					? svgOf(variant, size, grid)
					: format === 'svelte'
						? svelteOf(variant, size, grid)
						: tsxOf(variant, size, grid);
			let outputPath: string | undefined;
			const rawPath = optStr(args, 'outputPath');
			if (rawPath && rawPath.trim()) {
				if (!store.writeExport) throw new Error('Hosted exports return code only.');
				outputPath = await store.writeExport(rawPath.trim(), content);
			}
			return {
				iconId: icon.id,
				iconName: icon.name,
				variantId: variant.id,
				variantName: variant.name,
				format,
				size,
				viewBox: `0 0 ${grid} ${grid}`,
				outputPath,
				content
			};
		}
		case 'export_sprite': {
			const data = await loadStore();
			const ref = optStr(args, 'icon');
			const list: Icon[] = ref ? [findIconRef(data.icons, ref)] : data.icons;
			const content = sprite(list);
			let outputPath: string | undefined;
			const rawPath = optStr(args, 'outputPath');
			if (rawPath && rawPath.trim()) {
				if (!store.writeExport) throw new Error('Hosted exports return code only.');
				outputPath = await store.writeExport(rawPath.trim(), content);
			}
			return {
				iconCount: list.length,
				outputPath,
				content
			};
		}
		default:
			throw new Error(`Unknown tool "${name}".`);
	}
}

export function createMcpServer(store: McpIconStore) {
	const server = new Server(
		{ name: 'kata', version: '2.0.0' },
		{
			capabilities: { tools: {} },
			instructions: `Kata is a vector icon editor and store. Use its MCP tools to author icons on 16×16, 24×24 or 32×32 grids and read or export them as SVG, Svelte or React TSX.

Workflow:
1. Call list_icons / get_icon to inspect existing icons.
2. Create an icon with create_icon (one call can include all shapes and variants), or edit an existing icon with set_shapes / update_shape.
3. Shapes have type rect, ellipse, line, path, group or subtract. Rect/ellipse use x,y,w,h (circle: x=cx-r, y=cy-r, w=h=2r); line uses x1,y1,x2,y2; path uses absolute uppercase SVG path data d with only M, L, A, C, Z; group preserves editable children; subtract has children (first child is the base, rest cut out).
4. Defaults: fill="none", stroke="currentColor", sw=2, cap="round". Use fill for solid shapes; use stroke="none" when only filling.
5. Path data must be absolute uppercase commands (AI models often write relative lowercase SVG paths — convert them or use primitives).
6. Prefer coordinates inside 0..size; tool results report warnings for shapes outside the canvas. Call export_icon to get SVG/Svelte/TSX.

This MCP connection is bound to exactly one private Kata project. It cannot switch projects. Every request requires its project access key; no local icon store is used. Hosted exports return code only and cannot write files. Call list_icons first to confirm the connected project name and ID. Browser edits autosave and poll for project changes. Concurrent edits preserve both versions as a conflict copy; after a conflict, inspect both versions and do not automatically repeat the mutation. Keys may expire or be revoked. Never print or request the project key in tool arguments.`
		}
	);

	server.setRequestHandler(ListToolsRequestSchema, async () => ({
		tools: TOOLS.map((tool) => {
			if (store.writeExport || (tool.name !== 'export_icon' && tool.name !== 'export_sprite'))
				return tool;
			const properties: Record<string, unknown> = { ...tool.inputSchema.properties };
			delete properties.outputPath;
			return {
				...tool,
				description:
					tool.name === 'export_icon'
						? 'Render an icon as SVG, Svelte or TSX and return its code.'
						: 'Return an SVG sprite for one icon or the connected project.',
				inputSchema: { ...tool.inputSchema, properties }
			};
		})
	}));

	server.setRequestHandler(CallToolRequestSchema, async (request) => {
		const name = request.params.name;
		try {
			const args = argsObject(request.params.arguments);
			const data = await handleTool(name, args, store);
			const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
			return { content: [{ type: 'text' as const, text }] };
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			return {
				isError: true,
				content: [{ type: 'text' as const, text: message }]
			};
		}
	});

	return server;
}
