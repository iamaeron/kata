<script lang="ts">
	import { ContextMenu } from 'base-ui-svelte/context-menu';
	import { Menu } from 'base-ui-svelte/menu';
	import { onMount, tick, type Snippet } from 'svelte';
	import IconPencil from '@/assets/icons/icon-pencil.svelte';
	import IconDuplicateDuotone from '@/assets/icons/icon-duplicate-duotone.svelte';
	import IconFlipH from '@/assets/icons/icon-flip-horizontal.svelte';
	import IconFlipV from '@/assets/icons/icon-flip-vertical.svelte';
	import IconDown from '@/assets/icons/icon-layer-downward.svelte';
	import IconUp from '@/assets/icons/icon-layer-upward.svelte';
	import IconMagnet from '@/assets/icons/icon-magnet.svelte';
	import IconSnap from '@/assets/icons/icon-snap-point.svelte';
	import IconSubtract from '@/assets/icons/icon-subtract.svelte';
	import Dots from '@/assets/icons/icon-three-dots-horizontal.svelte';
	import IconTrash from '@/assets/icons/icon-trash.svelte';
	import { editor } from '@/core/editor.svelte';
	import type { Shape } from '@/core/types';
	import MenuHighlight from './ui/MenuHighlight.svelte';

	let { shape, children }: { shape: Shape; children: Snippet } = $props();
	let menuOpen = $state(false);
	let contextOpen = $state(false);
	let renaming = $state(false);
	let renameDraft = $state('');
	let renameInput = $state<HTMLInputElement>();
	function startRename() {
		renameDraft = shape.name || shape.type;
		renaming = true;
		void tick().then(() =>
			requestAnimationFrame(() => {
				if (!renaming) return;
				renameInput?.focus();
				renameInput?.select();
			})
		);
	}
	function finishRename(cancel = false) {
		if (!renaming) return;
		renaming = false;
		if (!cancel) editor.renameLayer(shape.id, renameDraft);
	}
	let isMac = $state(false);
	onMount(() => {
		isMac = /Mac|iPhone|iPad/.test(navigator.platform);
	});
	function selectTarget() {
		if (!editor.sel.has(shape.id)) editor.selectLayer(shape.id, false);
	}
	const targets = $derived(editor.sel.has(shape.id) ? editor.selShapes : [shape]);
	const topLevel = $derived(targets.every((s) => editor.shapes.some((top) => top.id === s.id)));
	const actions = $derived([
		{
			label: 'Rename',
			icon: IconPencil,
			run: startRename,
			disabled: false,
			preserveSelection: true
		},
		{
			label: 'Group layers',
			shortcut: isMac ? '⌘G' : 'Ctrl+G',
			icon: IconDuplicateDuotone,
			run: () => editor.group(),
			disabled: !topLevel || targets.length < 2
		},
		{
			label: 'Ungroup',
			shortcut: isMac ? '⇧⌘G' : 'Ctrl+Shift+G',
			icon: IconDuplicateDuotone,
			run: () => editor.ungroup(),
			disabled: !topLevel || targets.length !== 1 || shape.type !== 'group'
		},
		{
			label: 'Edit points',
			shortcut: isMac ? '↵' : 'Enter',
			icon: IconSnap,
			run: () => editor.editPts(shape.id),
			disabled: targets.length !== 1 || shape.type === 'subtract' || shape.type === 'group'
		},
		{
			label: 'Duplicate',
			shortcut: isMac ? '⌘D' : 'Ctrl+D',
			icon: IconDuplicateDuotone,
			run: () => editor.dupShapes(),
			disabled: false
		},
		{
			label: 'Bring forward',
			shortcut: isMac ? '⌘]' : 'Ctrl+]',
			icon: IconUp,
			run: () => editor.order(true),
			disabled: !topLevel
		},
		{
			label: 'Send backward',
			shortcut: isMac ? '⌘[' : 'Ctrl+[',
			icon: IconDown,
			run: () => editor.order(false),
			disabled: !topLevel
		},
		{
			label: 'Flip horizontal',
			shortcut: isMac ? '⇧H' : 'Shift+H',
			icon: IconFlipH,
			run: () => editor.flip(true, false),
			disabled: false
		},
		{
			label: 'Flip vertical',
			shortcut: isMac ? '⇧V' : 'Shift+V',
			icon: IconFlipV,
			run: () => editor.flip(false, true),
			disabled: false
		},
		{ label: 'Snap to grid', icon: IconMagnet, run: () => editor.snapShapes(), disabled: false },
		{
			label: 'Subtract',
			icon: IconSubtract,
			run: () => editor.subtract(),
			disabled: !topLevel || targets.length < 2
		},
		{
			label: 'Delete',
			shortcut: isMac ? '⌫' : 'Del',
			icon: IconTrash,
			run: () => editor.delShapes(),
			disabled: false
		}
	]);
	const itemClass =
		'flex w-full cursor-pointer items-center rounded-md px-3 gap-3 py-1.25 text-left text-[13px] outline-none data-[highlighted]:bg-bg data-[disabled]:cursor-default data-[disabled]:opacity-35';
	const popupClass =
		'popup-motion menu-surface z-60 min-w-64 rounded-lg border border-line bg-panel p-1 text-ink shadow-lg outline-none';
</script>

<ContextMenu.Root
	class="min-w-0 flex-1"
	bind:open={contextOpen}
	onOpenChange={(open) => {
		if (open) {
			menuOpen = false;
		}
	}}
>
	<ContextMenu.Trigger class="layer-row relative min-w-0 flex-1">
		<div class="pr-7">{@render children()}</div>
		{#if renaming}
			<input
				bind:this={renameInput}
				bind:value={renameDraft}
				aria-label="Rename layer"
				autocomplete="off"
				spellcheck={false}
				class="absolute inset-y-1 right-1 left-9 z-1 h-auto border-0 bg-[#2a2929] px-0 py-0 text-[13px] text-ink"
				onblur={() => finishRename()}
				onpointerdown={(e) => e.stopPropagation()}
				ondragstart={(e) => {
					e.preventDefault();
					e.stopPropagation();
				}}
				onkeydown={(e) => {
					e.stopPropagation();
					if (e.key === 'Enter' || e.key === 'Escape') {
						e.preventDefault();
						finishRename(e.key === 'Escape');
					}
				}}
			/>
		{/if}
		<Menu.Root
			bind:open={menuOpen}
			modal={false}
			onOpenChange={(open) => {
				if (open) {
					contextOpen = false;
				}
			}}
		>
			<Menu.Trigger
				aria-label={'Actions for ' + (shape.name || shape.type)}
				title="Layer actions"
				data-menu-active={menuOpen || contextOpen}
				data-ui-trigger
				draggable="false"
				style={renaming ? 'visibility: hidden' : undefined}
				ondragstart={(e) => {
					e.preventDefault();
					e.stopPropagation();
				}}
				class="layer-menu absolute top-1/2 right-0 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-mut hover:bg-[#343333] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-acc data-[menu-active=true]:bg-[#2a2929] data-[menu-active=true]:text-ink"
			>
				<Dots size={16} />
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Positioner sideOffset={4} align="end" class="z-60">
					<Menu.Popup aria-label="Layer actions" class={popupClass}>
						<MenuHighlight />
						{#each actions as action}
							<Menu.Item
								class={itemClass}
								disabled={action.disabled}
								onClick={() => {
									if (!action.preserveSelection) selectTarget();
									action.run();
								}}
							>
								<action.icon
									size={20}
									class={action.label === 'Delete' ? 'text-red-400' : 'text-mut'}
								/>
								<span class:text-red-400={action.label === 'Delete'}>{action.label}</span>
								{#if action.shortcut}<kbd
										class="ml-auto shrink-0 pl-4 font-sans text-[11px] whitespace-nowrap text-mut"
									>
										{action.shortcut}
									</kbd>{/if}
							</Menu.Item>
						{/each}
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	</ContextMenu.Trigger>
	<ContextMenu.Portal>
		<ContextMenu.Positioner class="z-60">
			<ContextMenu.Popup aria-label="Layer actions" class={popupClass}>
				<MenuHighlight />
				{#each actions as action}
					<ContextMenu.Item
						class={itemClass}
						disabled={action.disabled}
						onClick={() => {
							if (!action.preserveSelection) selectTarget();
							action.run();
						}}
					>
						<action.icon
							size={20}
							class={action.label === 'Delete' ? 'text-red-400' : 'text-mut'}
						/>
						<span class:text-red-400={action.label === 'Delete'}>{action.label}</span>
						{#if action.shortcut}<kbd
								class="ml-auto shrink-0 pl-4 font-sans text-[11px] whitespace-nowrap text-mut"
							>
								{action.shortcut}
							</kbd>{/if}
					</ContextMenu.Item>
				{/each}
			</ContextMenu.Popup>
		</ContextMenu.Positioner>
	</ContextMenu.Portal>
</ContextMenu.Root>

<style>
	:global(.layer-menu) {
		opacity: 0;
	}
	:global(.layer-row:hover .layer-menu),
	:global(.layer-row:focus-within .layer-menu),
	:global(.layer-menu[data-menu-active='true']) {
		opacity: 1;
	}
	@media (hover: none) {
		:global(.layer-menu) {
			opacity: 1;
		}
	}
</style>
