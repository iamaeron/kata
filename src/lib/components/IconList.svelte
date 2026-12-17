<script lang="ts">
	import { Menu } from 'base-ui-svelte/menu';
	import { Tooltip } from 'base-ui-svelte/tooltip';
	import { onMount } from 'svelte';
	import IconDuplicate from '@/assets/icons/icon-duplicate.svelte';
	import IconPlus from '@/assets/icons/icon-plus.svelte';
	import IconThreeDotsHorizontal from '@/assets/icons/icon-three-dots-horizontal.svelte';
	import IconTrash from '@/assets/icons/icon-trash.svelte';
	import { editor } from '@/core/editor.svelte.ts';
	import { GRID_SIZES, gridOf, svgOf } from '@/core/geometry.ts';
	import ItemButton from './ui/ItemButton.svelte';

	let dragId = $state<string | null>(null);
	let overId = $state<string | null>(null);
	let after = $state(false);
	let listEl: HTMLDivElement;
	let listContentEl: HTMLDivElement;
	let showTopFade = $state(false);
	let showBottomFade = $state(false);
	let newIconTooltipOpen = $state(false);

	function updateScrollFades() {
		if (!listEl) return;
		const maxScroll = listEl.scrollHeight - listEl.clientHeight;
		const top = listEl.scrollTop > 1;
		const bottom = maxScroll > 1 && listEl.scrollTop < maxScroll - 1;
		if (showTopFade !== top) showTopFade = top;
		if (showBottomFade !== bottom) showBottomFade = bottom;
	}

	onMount(() => {
		const observer = new ResizeObserver(updateScrollFades);
		observer.observe(listEl);
		observer.observe(listContentEl);
		updateScrollFades();
		return () => observer.disconnect();
	});

	function resetDrag() {
		dragId = null;
		overId = null;
		after = false;
	}

	function pickAction(id: string, action: 'dup' | 'del') {
		if (action === 'dup') editor.dupIcon(id);
		else editor.delIcon(id);
	}

	function onDragOver(e: DragEvent, id: string) {
		if (!dragId || dragId === id) return;
		e.preventDefault();
		if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
		const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
		overId = id;
		after = e.clientY > r.top + r.height / 2;
	}

	function onDrop(e: DragEvent) {
		e.preventDefault();
		const target =
			(e.currentTarget as HTMLElement).getAttribute('data-id') ??
			(e.target as HTMLElement)?.closest?.('[data-id]')?.getAttribute('data-id') ??
			overId;
		if (dragId && target) editor.moveIcon(dragId, target, after);
		resetDrag();
	}
</script>

<div class="flex h-full min-h-0 flex-col max-[900px]:h-auto">
	<div
		class="sticky top-0 z-20 -mx-3 -mt-3 mb-2 flex shrink-0 items-center justify-between bg-panel/95 pt-3 pr-5 pb-2 pl-3 backdrop-blur-md"
	>
		<h3 class="pl-2 text-sm font-bold">Icons</h3>
		<Menu.Root modal={false}>
			<Tooltip.Root bind:open={newIconTooltipOpen}>
				<Tooltip.Trigger render="span" class="inline-flex">
					<Menu.Trigger
						id="newi"
						aria-label="New icon"
						data-ui-trigger
						class="inline-flex aspect-square size-7 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-inherit [font:inherit] hover:bg-bg focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-acc active:bg-accbg"
						onfocus={() => (newIconTooltipOpen = true)}
						onblur={() => (newIconTooltipOpen = false)}
					>
						<IconPlus size={16} />
					</Menu.Trigger>
				</Tooltip.Trigger>
				<Tooltip.Portal>
					<Tooltip.Positioner side="bottom" sideOffset={6} align="end" class="z-50">
						<Tooltip.Popup
							class="popup-motion z-60 rounded-md border border-line bg-panel px-2 py-1 text-xs text-ink shadow-lg"
						>
							New icon
						</Tooltip.Popup>
					</Tooltip.Positioner>
				</Tooltip.Portal>
			</Tooltip.Root>
			<Menu.Portal>
				<Menu.Positioner sideOffset={4} align="start" class="z-50">
					<Menu.Popup
						aria-label="New icon size"
						class="popup-motion z-50 min-w-[7.5rem] rounded-md border border-line bg-panel p-1 text-ink shadow-lg outline-none"
					>
						{#each GRID_SIZES as n (n)}
							<Menu.Item
								class="flex w-full cursor-pointer items-center rounded px-2 py-1.5 text-left text-[13px] text-inherit outline-none data-[highlighted]:bg-bg"
								onClick={() => editor.newIcon(n)}
							>
								{n} × {n}
							</Menu.Item>
						{/each}
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	</div>
	<div class="relative min-h-0 flex-1 pt-1 max-[900px]:flex-none">
		<div
			bind:this={listEl}
			id="list"
			class="h-full min-h-0 overflow-y-auto overscroll-contain pr-3 pb-3 max-[900px]:h-auto max-[900px]:max-h-[50vh]"
			onscroll={updateScrollFades}
		>
			<div bind:this={listContentEl} class="flex flex-col gap-0.5">
				{#each editor.icons as i (i.id)}
					<div
						data-id={i.id}
						class="group relative {dragId === i.id ? 'opacity-40' : ''} {overId === i.id &&
						dragId !== i.id
							? after
								? 'drop-after'
								: 'drop-before'
							: ''}"
						draggable="true"
						role="listitem"
						ondragstart={(e) => {
							dragId = i.id;
							if (e.dataTransfer) {
								e.dataTransfer.effectAllowed = 'move';
								e.dataTransfer.setData('text/plain', i.id);
							}
						}}
						ondragover={(e) => onDragOver(e, i.id)}
						ondragleave={(e) => {
							if (
								!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null) &&
								overId === i.id
							)
								overId = null;
						}}
						ondrop={onDrop}
						ondragend={resetDrag}
					>
						<ItemButton
							on={i.id === editor.iconId}
							title="Drag to reorder"
							onclick={() => editor.selectIcon(i.id)}
						>
							<span class="flex shrink-0 text-mut group-data-[active=true]:text-acc">
								{@html svgOf(i.variants[0], 22, gridOf(i))}
							</span>
							<span class="flex-1 truncate">{i.name}</span>
							<em class="text-mut not-italic group-focus-within:invisible group-hover:invisible">
								{i.variants.length}
							</em>
						</ItemButton>
						<Menu.Root modal={false}>
							<Menu.Trigger
								aria-label="Icon actions"
								title="Icon actions"
								data-ui-trigger
								draggable="false"
								class="pointer-events-none absolute top-1/2 right-1 bottom-0 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-inherit opacity-0 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 hover:bg-bg focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-acc"
								ondragstart={(e) => {
									e.preventDefault();
									e.stopPropagation();
								}}
							>
								<IconThreeDotsHorizontal size={16} />
							</Menu.Trigger>
							<Menu.Portal>
								<Menu.Positioner sideOffset={4} align="end" class="z-50">
									<Menu.Popup
										aria-label="Icon actions"
										class="popup-motion z-50 min-w-[7.5rem] rounded-lg border border-line bg-panel p-1 text-ink shadow-lg outline-none"
									>
										<Menu.Item
											draggable="false"
											class="flex w-full cursor-pointer items-center rounded-md px-2 py-1.5 text-left text-[13px] text-inherit outline-none data-[highlighted]:bg-bg"
											onClick={() => pickAction(i.id, 'dup')}
										>
											<IconDuplicate size={22} class="mr-2 text-zinc-400" />
											Duplicate
										</Menu.Item>
										<Menu.Item
											draggable="false"
											class="flex w-full cursor-pointer items-center rounded-md px-2 py-1.5 text-left text-[13px] text-inherit outline-none data-[highlighted]:bg-bg"
											onClick={() => pickAction(i.id, 'del')}
										>
											<IconTrash size={22} class="mr-2 text-zinc-400" />
											Delete
										</Menu.Item>
									</Menu.Popup>
								</Menu.Positioner>
							</Menu.Portal>
						</Menu.Root>
					</div>
				{/each}
			</div>
		</div>
		{#if showTopFade}
			<div aria-hidden="true" class="scroll-edge-fade scroll-edge-fade-top"></div>
		{/if}
		{#if showBottomFade}
			<div aria-hidden="true" class="scroll-edge-fade scroll-edge-fade-bottom"></div>
		{/if}
	</div>
</div>
