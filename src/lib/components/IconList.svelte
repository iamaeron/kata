<script lang="ts">
	import { Menu } from 'base-ui-svelte/menu';
	import { Tooltip } from 'base-ui-svelte/tooltip';
	import { onMount, tick, untrack } from 'svelte';
	import { backOut } from 'svelte/easing';
	import { fade } from 'svelte/transition';
	import IconCloud from '@/assets/icons/icon-cloud.svelte';
	import IconCloudCheck from '@/assets/icons/icon-cloud-check.svelte';
	import IconDuplicate from '@/assets/icons/icon-duplicate.svelte';
	import IconDuplicateDuotone from '@/assets/icons/icon-duplicate-duotone.svelte';
	import IconImport from '@/assets/icons/icon-import.svelte';
	import IconPencil from '@/assets/icons/icon-pencil.svelte';
	import IconPlus from '@/assets/icons/icon-plus.svelte';
	import IconSearch from '@/assets/icons/icon-search.svelte';
	import IconThreeDotsHorizontal from '@/assets/icons/icon-three-dots-horizontal.svelte';
	import IconTrash from '@/assets/icons/icon-trash.svelte';
	import { editor } from '@/core/editor.svelte.ts';
	import { GRID_SIZES, gridOf, svgOf } from '@/core/geometry.ts';
	import AiIconActivity from './AiIconActivity.svelte';
	import Btn from './ui/Btn.svelte';
	import ItemButton from './ui/ItemButton.svelte';
	import MenuHighlight from './ui/MenuHighlight.svelte';

	let { onRetry }: { onRetry?: () => void } = $props();

	let dragId = $state<string | null>(null);
	let menuIconId = $state<string | null>(null);
	let renamingId = $state<string | null>(null);
	let renameDraft = $state('');
	let renameInput = $state<HTMLInputElement>();
	let overId = $state<string | null>(null);
	let after = $state(false);
	let listEl: HTMLDivElement;
	let listContentEl: HTMLDivElement;
	let showTopFade = $state(false);
	let showBottomFade = $state(false);
	let newIconTooltipOpen = $state(false);
	let searchOpen = $state(false);
	let searchQuery = $state('');
	let searchInput = $state<HTMLInputElement>();
	let searchTrigger = $state<HTMLButtonElement>();
	let importInput: HTMLInputElement;
	let filteredIcons = $derived.by(() => {
		const query = searchQuery.trim().toLowerCase();
		return query
			? editor.icons.filter((icon) => icon.name.toLowerCase().includes(query))
			: editor.icons;
	});
	let aiActivities = $derived(editor.activities.filter((a) => !a.failed && a.kind !== 'delete'));
	let activityByIcon = $derived.by(() => {
		const result = new Map<string, (typeof aiActivities)[number]>();
		for (const activity of aiActivities)
			if (activity.iconId && !result.has(activity.iconId)) result.set(activity.iconId, activity);
		return result;
	});
	let visibleIcons = $derived(filteredIcons);

	let visibleActivities = $derived.by(() => {
		const query = searchQuery.trim().toLowerCase();
		return aiActivities.filter(
			(a) =>
				a.kind === 'create' &&
				!a.finishedAt &&
				!editor.icons.some((icon) => icon.id === a.iconId) &&
				(!query || a.name.toLowerCase().includes(query))
		);
	});

	$effect(() => {
		if (searchOpen) searchInput?.focus();
	});

	let knownIds: Set<string> | null = null;
	let revealId = $state<string | null>(null);
	$effect(() => {
		const ids = editor.icons.map((icon) => icon.id);
		const previous = knownIds;
		knownIds = new Set(ids);
		if (!previous || (previous.size && !ids.some((id) => previous.has(id)))) return;
		const added = ids.filter((id) => !previous.has(id));
		if (!added.length) return;
		untrack(() => {
			revealId = added.includes(editor.iconId) ? editor.iconId : added[added.length - 1];
			if (revealId === editor.iconId) searchQuery = '';
		});
	});

	$effect(() => {
		const id = revealId;
		if (!id || !visibleIcons.some((icon) => icon.id === id)) return;
		let cancelled = false;
		void tick().then(() => {
			if (cancelled || !listEl) return;
			const item = Array.from(listContentEl.querySelectorAll<HTMLElement>('[data-id]')).find(
				(row) => row.dataset.id === id
			);
			if (!item) return;
			const box = item.getBoundingClientRect();
			const viewport = listEl.getBoundingClientRect();
			const padding = parseFloat(getComputedStyle(listEl).paddingBottom) || 0;
			const delta =
				box.bottom > viewport.bottom - padding
					? box.bottom - viewport.bottom + padding
					: box.top < viewport.top
						? box.top - viewport.top
						: 0;
			const isLast = item === listContentEl.lastElementChild;
			if (delta || isLast)
				listEl.scrollTo({
					top: isLast ? listEl.scrollHeight : listEl.scrollTop + delta,
					behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
				});
			revealId = null;
		});
		return () => {
			cancelled = true;
		};
	});

	function toggleSearch() {
		searchOpen = !searchOpen;
		newIconTooltipOpen = false;
		if (!searchOpen) {
			searchQuery = '';
			void tick().then(() => searchTrigger?.focus());
		}
	}

	async function onImportFile(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		try {
			editor.importJSONText(await file.text());
		} catch (err) {
			editor.msg((err as Error).message);
		}
	}

	function headerFade(node: Element) {
		return fade(node, {
			duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 120
		});
	}
	function searchTransition(_node: Element) {
		return {
			duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300,
			easing: backOut,
			css: (t: number) =>
				`opacity: ${Math.max(0, Math.min(1, t))}; transform: translateX(${8 * (1 - t)}px) scale(${0.96 + 0.04 * t}); transform-origin: right center;`
		};
	}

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
	function startRename(id: string) {
		const icon = editor.icons.find((icon) => icon.id === id);
		if (!icon) return;
		renameDraft = icon.name;
		renamingId = id;
		// Let the menu restore focus to its trigger before focusing the input.
		void tick().then(() =>
			requestAnimationFrame(() => {
				if (renamingId !== id) return;
				renameInput?.focus();
				renameInput?.select();
			})
		);
	}
	function finishRename(id: string, cancel = false) {
		if (renamingId !== id) return;
		const name = renameDraft.trim();
		const icon = editor.icons.find((icon) => icon.id === id);
		renamingId = null;
		if (!cancel && name && name !== icon?.name) editor.renameIcon(name, id);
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
		class="sticky top-0 z-20 -mx-3 -mt-3 mb-2 flex shrink-0 items-center justify-between bg-panel/95 pt-3 pr-5 pb-2 pl-3 backdrop-blur-md max-[900px]:mr-0"
	>
		<div class="grid min-h-7 w-full">
			{#if searchOpen}
				<div
					class="col-start-1 row-start-1 flex h-7 min-w-0 items-center gap-1.5 rounded-md bg-[#2a2929] pl-2"
					transition:searchTransition
					inert={!searchOpen}
				>
					<IconSearch size={16} class="shrink-0 text-mut" aria-hidden="true" />
					<input
						bind:this={searchInput}
						bind:value={searchQuery}
						type="search"
						aria-label="Search icons"
						placeholder="Search icons"
						class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-xs outline-none focus:outline-none"
						onkeydown={(e) => {
							if (e.key === 'Escape') {
								e.preventDefault();
								if (searchQuery) searchQuery = '';
								else toggleSearch();
							}
						}}
					/>
					<button
						type="button"
						aria-label="Close icon search"
						title="Close search"
						class="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-mut hover:bg-[#343333] hover:text-ink focus-visible:outline-2 focus-visible:outline-acc"
						onclick={toggleSearch}
					>
						<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
							<path
								d="M 6 6 L 18 18 M 18 6 L 6 18"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
							/>
						</svg>
					</button>
				</div>
			{:else}
				<div
					class="col-start-1 row-start-1 flex w-full items-center justify-between"
					transition:headerFade
					inert={searchOpen}
				>
					<h3 class="pl-2 text-sm font-bold">Icons</h3>
					<div class="flex items-center">
						<button
							bind:this={searchTrigger}
							type="button"
							aria-label="Search icons"
							title="Search icons"
							aria-expanded={false}
							class="inline-flex aspect-square size-7 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-inherit [font:inherit] hover:bg-[#343333] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-acc active:bg-[#2a2929]"
							onclick={toggleSearch}
						>
							<IconSearch size={16} />
						</button>

						<button
							type="button"
							aria-label="Import JSON"
							title="Import JSON"
							class="inline-flex aspect-square size-7 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-inherit [font:inherit] hover:bg-[#343333] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-acc active:bg-[#2a2929]"
							onclick={() => importInput.click()}
						>
							<IconImport size={16} aria-hidden="true" />
						</button>

						<div class="mx-2 h-4 border-l border-line"></div>

						<Menu.Root modal={false}>
							<Tooltip.Root bind:open={newIconTooltipOpen}>
								<Tooltip.Trigger render="span" class="inline-flex">
									<Menu.Trigger
										id="newi"
										aria-label="New icon"
										data-ui-trigger
										class="inline-flex aspect-square size-7 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-inherit [font:inherit] hover:bg-[#343333] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-acc active:bg-[#2a2929] data-[open]:bg-[#2a2929] data-[open]:text-ink"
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
										class="menu-surface popup-motion z-50 min-w-[7.5rem] rounded-md border border-line bg-panel p-1 text-ink shadow-lg outline-none"
									>
										<MenuHighlight />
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
				</div>
			{/if}
		</div>
		<input
			bind:this={importInput}
			type="file"
			accept="application/json,.json"
			aria-label="Import icons JSON file"
			class="hidden"
			onchange={onImportFile}
		/>
	</div>
	<div class="relative min-h-0 flex-1 pt-1 max-[900px]:flex-none">
		<div
			bind:this={listEl}
			id="list"
			class="h-full min-h-0 overflow-y-auto overscroll-contain pr-3 pb-3 max-[900px]:h-auto max-[900px]:max-h-[50vh]"
			onscroll={updateScrollFades}
		>
			<div bind:this={listContentEl} class="flex flex-col gap-0.5">
				{#each visibleIcons as i (i.id)}
					<div
						data-id={i.id}
						class="group relative {dragId === i.id ? 'opacity-40' : ''} {overId === i.id &&
						dragId !== i.id
							? after
								? 'drop-after'
								: 'drop-before'
							: ''}"
						draggable={renamingId !== i.id}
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
							hoverClass="hover:bg-[#343333]"
							title="Drag to reorder"
							onclick={() => editor.selectIcon(i.id)}
						>
							{#if activityByIcon.get(i.id) && renamingId !== i.id}
								<AiIconActivity activity={activityByIcon.get(i.id)!} icon={i} />
							{:else}
								<span
									class="flex shrink-0 text-mut group-data-[active=true]:fill-acc group-data-[active=true]:text-acc"
								>
									{@html svgOf(i.variants[0], 22, gridOf(i))}
								</span>
								<span class="min-w-0 flex-1 truncate" class:invisible={renamingId === i.id}>
									{i.name}
								</span>
							{/if}
							<em
								class="text-mut not-italic group-focus-within:invisible group-hover:invisible {menuIconId ===
								i.id
									? 'invisible'
									: ''}"
							>
								{i.variants.length}
							</em>
						</ItemButton>
						{#if renamingId === i.id}
							<input
								bind:this={renameInput}
								bind:value={renameDraft}
								aria-label="Rename icon"
								autocomplete="off"
								spellcheck={false}
								class="absolute inset-y-1 right-1 left-9 h-auto border-0 bg-[#2a2929] px-0 py-0 text-[13px] text-ink"
								onblur={() => finishRename(i.id)}
								onkeydown={(e) => {
									e.stopPropagation();
									if (e.key === 'Enter' || e.key === 'Escape') {
										e.preventDefault();
										finishRename(i.id, e.key === 'Escape');
									}
								}}
							/>
						{/if}
						<Menu.Root
							modal={false}
							onOpenChange={(open) => {
								if (open) menuIconId = i.id;
								else if (menuIconId === i.id) menuIconId = null;
							}}
						>
							<Menu.Trigger
								aria-label="Icon actions"
								title="Icon actions"
								data-ui-trigger
								draggable="false"
								style={renamingId === i.id ? 'visibility: hidden' : undefined}
								class="pointer-events-none absolute top-1/2 right-1 bottom-0 inline-flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-inherit opacity-0 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 hover:bg-[#343333] focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-acc data-[open]:pointer-events-auto data-[open]:bg-[#2a2929] data-[open]:text-ink data-[open]:opacity-100"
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
										class="menu-surface popup-motion z-50 min-w-[7.5rem] rounded-lg border border-line bg-panel p-1 text-ink shadow-lg outline-none"
									>
										<MenuHighlight />
										<Menu.Item
											draggable="false"
											class="flex w-full cursor-pointer items-center rounded-md px-2 py-1.5 text-left text-[13px] text-inherit outline-none data-[highlighted]:bg-bg"
											onClick={() => startRename(i.id)}
										>
											<IconPencil size={22} class="mr-2 text-mut" />
											Rename
										</Menu.Item>
										<Menu.Item
											draggable="false"
											class="flex w-full cursor-pointer items-center rounded-md px-2 py-1.5 text-left text-[13px] text-inherit outline-none data-[highlighted]:bg-bg"
											onClick={() => pickAction(i.id, 'dup')}
										>
											<IconDuplicateDuotone size={22} class="mr-2 text-mut" />
											Duplicate
										</Menu.Item>
										<Menu.Item
											draggable="false"
											class="flex w-full cursor-pointer items-center rounded-md px-2 py-1.5 text-left text-[13px] text-inherit outline-none data-[highlighted]:bg-bg"
											onClick={() => pickAction(i.id, 'del')}
										>
											<IconTrash size={22} class="mr-2 text-mut" />
											Delete
										</Menu.Item>
									</Menu.Popup>
								</Menu.Positioner>
							</Menu.Portal>
						</Menu.Root>
					</div>
				{/each}
				{#each visibleActivities as a (a.id)}
					<div
						class="flex w-full items-center gap-2 rounded-lg p-[4px_6px]"
						role="status"
						aria-live="polite"
						aria-label={`AI ${a.kind === 'create' ? 'creating' : 'updating'} ${a.name}`}
						title={`AI ${a.kind === 'create' ? 'creating' : 'updating'} ${a.name}`}
					>
						<span class="ai-skeleton ai-skeleton-icon" aria-hidden="true"></span>
						<span class="flex min-w-0 flex-1 flex-col gap-1.5" aria-hidden="true">
							<span class="ai-skeleton ai-skeleton-name"></span>
							<span class="truncate text-[10px] leading-none text-mut">
								AI {a.kind === 'create' ? 'creating' : 'updating'}
								{a.name}
							</span>
						</span>
					</div>
				{/each}
				{#if searchQuery && visibleIcons.length === 0 && visibleActivities.length === 0}
					<p class="px-2 py-3 text-center text-xs text-mut">No icons found</p>
				{/if}
			</div>
		</div>
		{#if showTopFade}
			<div aria-hidden="true" class="scroll-edge-fade scroll-edge-fade-top"></div>
		{/if}
		{#if showBottomFade}
			<div aria-hidden="true" class="scroll-edge-fade scroll-edge-fade-bottom"></div>
		{/if}
	</div>
	<div class="flex pr-3 pb-3">
		<div
			class="flex w-full items-center gap-2 rounded-lg bg-white/[0.035] p-2 text-xs text-mut"
			role="status"
			aria-live="polite"
		>
			<span
				aria-hidden="true"
				class:animate-pulse={editor.projectName && editor.syncStatus === 'connecting'}
			>
				{#if editor.projectName && editor.syncStatus === 'synced'}<IconCloudCheck
						size={20}
					/>{:else}<IconCloud size={20} />{/if}
			</span>
			{#if editor.projectName && editor.syncStatus === 'error'}
				<span class="min-w-0 flex-1" title={editor.syncError}>Save failed</span>
				<Btn small title={editor.syncError} onclick={onRetry}>Retry</Btn>
			{:else}
				<span>
					{editor.projectName
						? editor.syncStatus === 'connecting'
							? 'Saving…'
							: editor.syncStatus === 'synced'
								? 'All changes saved'
								: 'Waiting to sync'
						: 'Saved in this browser'}
				</span>
			{/if}
		</div>
	</div>
</div>
