<script lang="ts">
	import { Menu } from 'base-ui-svelte/menu';
	import IconSave from '@/assets/icons/icon-arrow-down-underline.svelte';
	import IconCode from '@/assets/icons/icon-code.svelte';
	import IconCopy from '@/assets/icons/icon-copy.svelte';
	import IconCurlyBraces from '@/assets/icons/icon-curly-braces.svelte';
	import IconTypeScript from '@/assets/icons/icon-file-icon-typescript.svelte';
	import IconImage from '@/assets/icons/icon-image.svelte';
	import IconSvelte from '@/assets/icons/icon-svelte.svelte';
	import { editor } from '@/core/editor.svelte.ts';
	import ExportColorPicker from './ExportColorPicker.svelte';
	import MenuHighlight from './ui/MenuHighlight.svelte';
	import SelectField from './ui/SelectField.svelte';

	let { portalContainer, showCode = false }: { portalContainer?: HTMLElement; showCode?: boolean } =
		$props();

	const sizes = [16, 24, 32, 48, 64, 128, 256, 512];
	const sizeOptions = sizes.map((n) => ({ value: String(n), label: String(n) }));
	const saveOptions = [
		{ label: 'SVG', icon: IconCode, run: () => editor.exportSVG() },
		{ label: 'Svelte', icon: IconSvelte, run: () => editor.exportSvelte() },
		{ label: 'TSX', icon: IconTypeScript, run: () => editor.exportTSX() },
		{ label: 'PNG', icon: IconImage, run: () => editor.exportPNG() },
		{ label: 'JSON', icon: IconCurlyBraces, run: () => editor.exportJSON() }
	];
	const copyOptions = [
		{ label: 'SVG', icon: IconCode, run: () => editor.copySVG() },
		{ label: 'Svelte', icon: IconSvelte, run: () => editor.copySvelte() },
		{ label: 'TSX', icon: IconTypeScript, run: () => editor.copyTSX() },
		{ label: 'JSON', icon: IconCurlyBraces, run: () => editor.copyJSON() }
	];
</script>

<div class="space-y-3">
	<div class="grid grid-cols-2 items-center gap-3">
		<span class="text-mut">Size</span><SelectField
			id="size"
			{portalContainer}
			class="w-full"
			triggerClass="h-7 border-0"
			ariaLabel="Export size"
			value={String(editor.size)}
			options={sizeOptions}
			onChange={(value) => (editor.size = +value)}
		/>
	</div>
	<div class="grid grid-cols-2 items-center gap-3">
		<span class="text-mut">PNG color</span><ExportColorPicker
			value={editor.pngColor}
			onChange={(color) => (editor.pngColor = color)}
			{portalContainer}
		/>
	</div>
</div>
<div class="mt-4 flex flex-col gap-2">
	<Menu.Root modal={false}>
		<Menu.Trigger
			id="save-as"
			class="inline-flex w-full cursor-pointer items-center gap-2 rounded-md bg-[#2a2929] px-2.5 py-1 text-inherit [font:inherit] hover:bg-[#343333] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-acc"
		>
			<IconSave size={18} aria-hidden="true" />Save as ...
			<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" class="ml-auto opacity-60">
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
		<Menu.Portal container={portalContainer}>
			<Menu.Positioner sideOffset={4} align="start" class="z-50">
				<Menu.Popup
					aria-label="Save as format"
					class="menu-surface popup-motion z-50 min-w-[8rem] rounded-md border border-line bg-panel p-1 text-ink shadow-lg outline-none"
				>
					<MenuHighlight />
					{#each saveOptions as option (option.label)}
						<Menu.Item
							class="flex w-full cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-[13px] text-inherit outline-none data-[highlighted]:bg-bg"
							onClick={option.run}
						>
							<option.icon size={18} class="shrink-0 text-mut" aria-hidden="true" />
							{option.label}
						</Menu.Item>
					{/each}
				</Menu.Popup>
			</Menu.Positioner>
		</Menu.Portal>
	</Menu.Root>
	<Menu.Root modal={false}>
		<Menu.Trigger
			id="copy-as"
			class="inline-flex w-full cursor-pointer items-center gap-2 rounded-md bg-[#2a2929] px-2.5 py-1 text-inherit [font:inherit] hover:bg-[#343333] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-acc"
		>
			<IconCopy size={18} aria-hidden="true" />Copy as ...
			<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" class="ml-auto opacity-60">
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
		<Menu.Portal container={portalContainer}>
			<Menu.Positioner sideOffset={4} align="start" class="z-50">
				<Menu.Popup
					aria-label="Copy as format"
					class="menu-surface popup-motion z-50 min-w-[8rem] rounded-md border border-line bg-panel p-1 text-ink shadow-lg outline-none"
				>
					<MenuHighlight />
					{#each copyOptions as option (option.label)}
						<Menu.Item
							class="flex w-full cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-[13px] text-inherit outline-none data-[highlighted]:bg-bg"
							onClick={option.run}
						>
							<option.icon size={18} class="shrink-0 text-mut" aria-hidden="true" />
							{option.label}
						</Menu.Item>
					{/each}
				</Menu.Popup>
			</Menu.Positioner>
		</Menu.Portal>
	</Menu.Root>
	<Menu.Root modal={false}>
		<Menu.Trigger
			id="sprite-as"
			class="inline-flex w-full cursor-pointer items-center gap-2 rounded-md bg-[#2a2929] px-2.5 py-1 text-inherit [font:inherit] hover:bg-[#343333]"
		>
			<svg
				width="18"
				height="18"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="1.5"
				aria-hidden="true"
			>
				<rect x="3" y="3" width="18" height="18" rx="3" /><path d="M12 3V21M3 12H21" /><circle
					cx="7.5"
					cy="7.5"
					r="1.5"
				/><path d="M15 7.5H18M7.5 15V18M15 15H18V18H15Z" />
			</svg>
			Sprite ...<span class="ml-auto text-xs opacity-60" aria-hidden="true">⌄</span>
		</Menu.Trigger>
		<Menu.Portal container={portalContainer}>
			<Menu.Positioner sideOffset={4} align="start" class="z-50">
				<Menu.Popup
					aria-label="Sprite scope"
					class="menu-surface min-w-40 p-1 text-ink outline-none"
				>
					<MenuHighlight />
					<Menu.Item
						class="flex cursor-pointer rounded px-2 py-1.5 text-left text-[13px] outline-none"
						onClick={() => editor.exportSprite(false)}
					>
						This icon
					</Menu.Item>
					<Menu.Item
						class="flex cursor-pointer rounded px-2 py-1.5 text-left text-[13px] outline-none"
						onClick={() => editor.exportSprite(true)}
					>
						All icons
					</Menu.Item>
				</Menu.Popup>
			</Menu.Positioner>
		</Menu.Portal>
	</Menu.Root>
</div>
{#if showCode}<textarea
		id="code"
		readonly
		aria-label="SVG code"
		class="mt-4 h-[160px] w-full resize-y font-mono text-[11px] leading-[1.4]"
		value={editor.code}></textarea>{/if}
