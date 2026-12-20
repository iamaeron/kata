<script lang="ts">
	import MenuHighlight from './ui/MenuHighlight.svelte';
	import { Menu } from 'base-ui-svelte/menu';
	import { editor } from '@/core/editor.svelte.ts';
	import type { VariantKind } from '@/core/types.ts';

	const presets: { kind: VariantKind; label: string; hint: string }[] = [
		{ kind: 'bold', label: 'Bold', hint: 'Thicker strokes' },
		{ kind: 'light', label: 'Light', hint: 'Thinner strokes' },
		{ kind: 'filled', label: 'Filled', hint: 'Fill closed shapes' },
		{
			kind: 'duotone',
			label: 'Duotone',
			hint: 'Outline plus a secondary tinted fill'
		}
	];
</script>

<Menu.Root modal={false}>
	<Menu.Trigger
		id="addv"
		title="Add a new variant based on the current one"
		data-ui-trigger
		class="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 py-1 text-inherit [font:inherit] hover:border-acc focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-acc"
	>
		Add
		<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" class="opacity-60">
			<path
				d="M2 3.5 5 6.5 8 3.5"
				fill="none"
				stroke="currentColor"
				stroke-width="1.4"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	</Menu.Trigger>
	<Menu.Portal>
		<Menu.Positioner sideOffset={4} align="start" class="z-50">
			<Menu.Popup
				aria-label="Variant type"
				class="menu-surface popup-motion z-50 min-w-[10.5rem] rounded-md border border-line bg-panel p-1 text-ink shadow-lg outline-none"
			>
				<MenuHighlight />
				{#each presets as p (p.kind)}
					<Menu.Item
						title={p.hint}
						class="flex w-full cursor-pointer items-center rounded px-2 py-1.5 text-left text-[13px] text-inherit outline-none data-[highlighted]:bg-bg"
						onClick={() => editor.addVariant(p.kind)}
					>
						{p.label}
					</Menu.Item>
				{/each}
			</Menu.Popup>
		</Menu.Positioner>
	</Menu.Portal>
</Menu.Root>
