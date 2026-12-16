<script lang="ts">
import IconDuplicate from "@/assets/icons/icon-duplicate.svelte";
import IconPlus from "@/assets/icons/icon-plus.svelte";
import IconThreeDotsHorizontal from "@/assets/icons/icon-three-dots-horizontal.svelte";
import IconTrash from "@/assets/icons/icon-trash.svelte";
import { editor } from "@/core/editor.svelte.ts";
import { svgOf } from "@/core/geometry.ts";
import ActionIcon from "./ui/ActionIcon.svelte";
import ItemButton from "./ui/ItemButton.svelte";

let dragId = $state<string | null>(null);
let overId = $state<string | null>(null);
let after = $state(false);
let menuId = $state<string | null>(null);

function resetDrag() {
	dragId = null;
	overId = null;
	after = false;
}

function pickAction(id: string, action: "dup" | "del") {
	menuId = null;
	if (action === "dup") editor.dupIcon(id);
	else editor.delIcon(id);
}

$effect(() => {
	if (!menuId) return;
	const onDown = (e: PointerEvent) => {
		const target = e.target as Element | null;
		const wrap = target?.closest?.("[data-icon-menu]");
		if (wrap?.getAttribute("data-icon-menu") !== menuId) menuId = null;
	};
	const onKey = (e: KeyboardEvent) => {
		if (e.key === "Escape") {
			e.preventDefault();
			e.stopPropagation();
			menuId = null;
		}
	};
	window.addEventListener("pointerdown", onDown, true);
	window.addEventListener("keydown", onKey, true);
	return () => {
		window.removeEventListener("pointerdown", onDown, true);
		window.removeEventListener("keydown", onKey, true);
	};
});

function onDragOver(e: DragEvent, id: string) {
	if (!dragId || dragId === id) return;
	e.preventDefault();
	if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
	const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
	overId = id;
	after = e.clientY > r.top + r.height / 2;
}

function onDrop(e: DragEvent) {
	e.preventDefault();
	const target =
		(e.currentTarget as HTMLElement).getAttribute("data-id") ??
		(e.target as HTMLElement)
			?.closest?.("[data-id]")
			?.getAttribute("data-id") ??
		overId;
	if (dragId && target) editor.moveIcon(dragId, target, after);
	resetDrag();
}
</script>

<div class="flex flex-wrap pl-2 items-center justify-between gap-1.5">
	<h3 class="text-sm font-bold first:mt-0">Icons</h3>
	<ActionIcon id="newi" label="New icon" onclick={() => editor.newIcon()}>
		<IconPlus size={16} />
	</ActionIcon>
	<!-- <Btn id="dupi" onclick={() => editor.dupIcon()}>Duplicate</Btn>
	<Btn id="deli" onclick={() => editor.delIcon()}>Delete</Btn> -->
</div>
<div id="list" class="mt-2 flex flex-col gap-0.5">
	{#each editor.icons as i (i.id)}
		<div
			data-id={i.id}
			class="group relative {dragId === i.id ? 'opacity-40' : ''} {overId === i.id && dragId !== i.id ? (after ? 'drop-after' : 'drop-before') : ''}"
			draggable="true"
			role="listitem"
			ondragstart={(e) => {
				dragId = i.id;
				if (e.dataTransfer) {
					e.dataTransfer.effectAllowed = "move";
					e.dataTransfer.setData("text/plain", i.id);
				}
			}}
			ondragover={(e) => onDragOver(e, i.id)}
			ondragleave={(e) => {
				if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null) && overId === i.id)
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
				<span class="flex shrink-0">{@html svgOf(i.variants[0], 22)}</span>
				<span class="flex-1 truncate">{i.name}</span>
				<em
					class="not-italic text-mut {menuId === i.id
						? 'invisible'
						: 'group-hover:invisible group-focus-within:invisible'}">{i.variants.length}</em
				>
			</ItemButton>
			<div
				role="group"
				aria-label="Icon actions"
				class="absolute top-0 right-1 bottom-0 flex items-center {menuId === i.id
					? 'pointer-events-auto opacity-100 z-50'
					: 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100'}"
				data-icon-menu={i.id}
				ondragstart={(e) => {
					e.preventDefault();
					e.stopPropagation();
				}}
			>
				<ActionIcon
					label="Icon actions"
					draggable="false"
					aria-haspopup="menu"
					aria-expanded={menuId === i.id ? 'true' : 'false'}
					onclick={() => (menuId = menuId === i.id ? null : i.id)}
				>
					<IconThreeDotsHorizontal size={16} />
				</ActionIcon>
				{#if menuId === i.id}
					<div
						role="menu"
						aria-label="Icon actions"
						class="absolute top-full right-0 z-50 mt-1 min-w-[7.5rem] rounded-md border border-line bg-panel p-1 shadow-lg"
					>
						<button
							type="button"
							role="menuitem"
							draggable="false"
							class="flex w-full cursor-pointer items-center rounded px-2 py-1.5 text-left text-[13px] text-inherit hover:bg-bg focus-visible:bg-bg"
							onclick={() => pickAction(i.id, 'dup')}
						>
							<IconDuplicate size={20} class="opacity-50 mr-2" />
							Duplicate
						</button>
						<button
							type="button"
							role="menuitem"
							draggable="false"
							class="flex w-full cursor-pointer items-center rounded px-2 py-1.5 text-left text-[13px] text-inherit hover:bg-bg focus-visible:bg-bg"
							onclick={() => pickAction(i.id, 'del')}
						>
							<IconTrash size={20} class="opacity-50 mr-2" />
							Delete
						</button>
					</div>
				{/if}
			</div>
		</div>
	{/each}
</div>
