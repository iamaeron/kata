<script lang="ts">
	import MenuHighlight from './ui/MenuHighlight.svelte';
	import { Menu } from 'base-ui-svelte/menu';
	import IconEye from '@/assets/icons/icon-eye.svelte';
	import { editor } from '@/core/editor.svelte.ts';
	import { svgOf } from '@/core/geometry.ts';

	const sizes = [16, 24, 32, 48, 64, 128];
</script>

<Menu.Root modal={false}>
	<Menu.Trigger
		id="pvbtn"
		title="Preview icon at different sizes"
		data-ui-trigger
		class="cursor-pointer rounded-xl border border-line bg-panel p-1.5 text-inherit [font:inherit] hover:border-acc focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-acc"
	>
		<IconEye size={24} />
	</Menu.Trigger>
	<Menu.Portal>
		<Menu.Positioner sideOffset={6} align="start" class="z-50">
			<Menu.Popup
				aria-label="Preview size"
				class="menu-surface popup-motion z-50 flex min-w-[150px] flex-col gap-1 rounded-md border border-line bg-panel p-1 shadow-xl outline-none"
			>
				<MenuHighlight />
				{#each sizes as n (n)}
					<Menu.Item
						id={`pv${n}`}
						class="flex w-full cursor-pointer items-center gap-2 rounded border border-line px-2 py-1 text-left text-[13px] text-inherit outline-none data-[highlighted]:bg-bg {editor.size ===
						n
							? 'border-acc bg-accbg text-acc'
							: ''}"
						onClick={() => (editor.size = n)}
					>
						<span class="shrink-0">{@html svgOf(editor.variant, n, editor.grid)}</span>
						<span class="text-xs text-mut">{n}</span>
						{#if editor.size === n}
							<span class="ml-auto text-[10px]">active</span>
						{/if}
					</Menu.Item>
				{/each}
			</Menu.Popup>
		</Menu.Positioner>
	</Menu.Portal>
</Menu.Root>
