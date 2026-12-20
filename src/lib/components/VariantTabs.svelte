<script lang="ts">
	import { Tooltip } from 'base-ui-svelte/tooltip';
	import IconDuplicate from '@/assets/icons/icon-duplicate.svelte';
	import IconDuplicateFilled from '@/assets/icons/icon-duplicate-filled.svelte';
	import IconPencilFilled from '@/assets/icons/icon-pen-filled.svelte';
	import IconTrash from '@/assets/icons/icon-trash.svelte';
	import IconTrashFilled from '@/assets/icons/icon-trash-filled.svelte';
	import { editor } from '@/core/editor.svelte.ts';
	import { svgOf } from '@/core/geometry.ts';
	import type { Variant } from '@/core/types.ts';
	import AddVariantMenu from './AddVariantMenu.svelte';

	let editingId = $state<string | null>(null);
	let draft = $state('');
	let editInput = $state<HTMLInputElement | null>(null);

	$effect(() => {
		if (editingId && editInput) {
			editInput.focus();
			editInput.select();
		}
	});

	function startEdit(v: Variant) {
		editor.selectVariant(v.id);
		editingId = v.id;
		draft = v.name;
	}

	function duplicate(v: Variant) {
		editor.selectVariant(v.id);
		editor.addVariant('copy');
	}

	function commitEdit(v: Variant) {
		if (editingId !== v.id) return;
		if (draft.trim() !== v.name.trim() || !draft.trim()) editor.renameVariant(draft, v.id);
		editingId = null;
		draft = '';
	}

	function cancelEdit() {
		editingId = null;
		draft = '';
	}

	function onEditKeydown(e: KeyboardEvent, v: Variant) {
		if (e.key === 'Enter') {
			e.preventDefault();
			commitEdit(v);
		} else if (e.key === 'Escape') {
			e.preventDefault();
			cancelEdit();
		}
	}

	function remove(v: Variant) {
		if (editingId === v.id) cancelEdit();
		editor.removeVariant(v.id);
	}
</script>

<section id="variants" class="rounded-xl bg-panel p-2 shadow-[inset_0_2px_0_1px_(--color-red-300)]">
	<div class="mb-1.5 flex items-center justify-between gap-1 pl-1">
		<h3 class="text-sm font-bold">Variants</h3>
		<div class="flex items-center gap-1">
			<AddVariantMenu />
		</div>
	</div>
	<div id="tabs" class="flex flex-col gap-0.5">
		{#each editor.icon.variants as v (v.id)}
			{@const active = v.id === editor.variantId}
			<div class="group relative">
				{#if editingId === v.id}
					<div
						class="flex w-full items-center gap-2 rounded-lg border border-acc bg-accbg p-[4px_6px] text-acc"
					>
						<span class="flex shrink-0">{@html svgOf(v, 20, editor.grid)}</span>
						<input
							bind:this={editInput}
							bind:value={draft}
							aria-label="Variant name"
							class="min-w-0 flex-1 rounded-md border border-line bg-cv px-1.5 py-0.5 text-[13px] text-ink outline-none"
							onkeydown={(e) => onEditKeydown(e, v)}
							onblur={() => commitEdit(v)}
						/>
					</div>
				{:else}
					<button
						type="button"
						onclick={() => editor.selectVariant(v.id)}
						ondblclick={(e) => {
							if ((e.target as HTMLElement).closest('[data-vname]')) {
								e.stopPropagation();
								startEdit(v);
							}
						}}
						class="flex w-full cursor-pointer items-center gap-2 rounded-lg p-[4px_6px] text-left [font:inherit] {active
							? 'border-acc bg-accbg text-acc'
							: 'border-transparent bg-transparent hover:bg-[#343333]'}"
					>
						<span class="flex shrink-0">{@html svgOf(v, 18, editor.grid)}</span>
						<span
							data-vname
							class="min-w-0 flex-1 truncate pr-2 group-focus-within:pr-20 group-hover:pr-20"
							title={v.name}
						>
							{v.name}
						</span>
					</button>
					<div
						class="pointer-events-none absolute top-1/2 right-1 flex -translate-y-1/2 items-center opacity-0 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100"
					>
						<Tooltip.Root>
							<Tooltip.Trigger
								aria-label="Rename variant"
								class="inline-flex size-6 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-0 text-mut [font:inherit] hover:bg-[#343333] hover:text-ink"
								onclick={() => startEdit(v)}
							>
								<IconPencilFilled size={13} />
							</Tooltip.Trigger>
							<Tooltip.Portal>
								<Tooltip.Positioner side="top" sideOffset={6} class="z-50">
									<Tooltip.Popup
										class="popup-motion z-60 rounded-md border border-line bg-panel px-2 py-1 text-xs text-ink shadow-lg"
									>
										Rename variant
									</Tooltip.Popup>
								</Tooltip.Positioner>
							</Tooltip.Portal>
						</Tooltip.Root>
						<Tooltip.Root>
							<Tooltip.Trigger
								aria-label="Duplicate variant"
								class="inline-flex size-6 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-0 text-mut [font:inherit] hover:bg-[#343333] hover:text-ink"
								onclick={() => duplicate(v)}
							>
								<IconDuplicateFilled size={13} />
							</Tooltip.Trigger>
							<Tooltip.Portal>
								<Tooltip.Positioner side="top" sideOffset={6} class="z-50">
									<Tooltip.Popup
										class="popup-motion z-60 rounded-md border border-line bg-panel px-2 py-1 text-xs text-ink shadow-lg"
									>
										Duplicate variant
									</Tooltip.Popup>
								</Tooltip.Positioner>
							</Tooltip.Portal>
						</Tooltip.Root>
						<Tooltip.Root>
							{#if editor.icon.variants.length < 2}
								<Tooltip.Trigger render="span" class="inline-flex">
									<button
										type="button"
										aria-label="Delete variant"
										disabled
										class="inline-flex size-6 cursor-default items-center justify-center rounded border-0 bg-transparent p-0 text-mut opacity-40 [font:inherit]"
									>
										<IconTrashFilled size={13} />
									</button>
								</Tooltip.Trigger>
							{:else}
								<Tooltip.Trigger
									aria-label="Delete variant"
									class="inline-flex size-6 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-0 text-mut [font:inherit] hover:bg-[#343333] hover:text-ink"
									onclick={() => remove(v)}
								>
									<IconTrashFilled size={13} />
								</Tooltip.Trigger>
							{/if}
							<Tooltip.Portal>
								<Tooltip.Positioner side="top" sideOffset={6} class="z-50">
									<Tooltip.Popup
										class="popup-motion z-60 rounded-md border border-line bg-panel px-2 py-1 text-xs text-ink shadow-lg"
									>
										Delete variant
										{#if editor.icon.variants.length < 2}
											- at least one variant must remain
										{/if}
									</Tooltip.Popup>
								</Tooltip.Positioner>
							</Tooltip.Portal>
						</Tooltip.Root>
					</div>
				{/if}
			</div>
		{/each}
	</div>
</section>
