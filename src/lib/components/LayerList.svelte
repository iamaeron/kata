<script lang="ts">
	import { editor } from '@/core/editor.svelte.ts';
	import { el } from '@/core/geometry.ts';
	import type { Shape } from '@/core/types.ts';
	import LayerActions from './LayerActions.svelte';
	import ItemButton from './ui/ItemButton.svelte';

	const list = $derived([...editor.shapes].reverse());

	let dragId = $state<string | null>(null);
	let overId = $state<string | null>(null);
	let below = $state(false);

	function resetDrag() {
		dragId = null;
		overId = null;
		below = false;
	}

	function onDragOver(e: DragEvent, id: string) {
		if (!dragId || dragId === id) return;
		e.preventDefault();
		if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
		const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
		overId = id;
		below = e.clientY > r.top + r.height / 2;
	}

	function onDrop(e: DragEvent) {
		e.preventDefault();
		const target =
			(e.currentTarget as HTMLElement).getAttribute('data-id') ??
			(e.target as HTMLElement)?.closest?.('[data-id]')?.getAttribute('data-id') ??
			overId;
		if (dragId && target) editor.moveShape(dragId, target, below);
		resetDrag();
	}

	const kidsOf = (s: Shape) =>
		(s.type === 'subtract' || s.type === 'group') && s.children && s.children.length
			? s.children
			: null;
	const label = (s: Shape) => (s.type === 'subtract' ? 'subtract' : s.name || s.type);
</script>

{#snippet thumb(s: Shape)}
	<span class="flex h-[22px] w-[22px] shrink-0 items-center justify-center">
		<svg viewBox={`0 0 ${editor.grid} ${editor.grid}`} width="18" height="18" fill="none">
			{@html el(s)}
		</svg>
	</span>
{/snippet}

{#snippet nested(list: Shape[], depth: number, parentType: string)}
	<div class="flex flex-col gap-0.5 {depth > 1 ? 'ml-4 border-l border-line pl-1.5' : ''}">
		{#each list as c, idx (c.id)}
			<div class="relative">
				<div class="flex items-center gap-0.5">
					{#if kidsOf(c)}
						<button
							type="button"
							class="flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-0 text-[10px] text-mut hover:bg-[#343333] hover:text-ink"
							aria-label="Toggle children"
							aria-expanded={editor.expanded.has(c.id)}
							onclick={() => editor.toggleExpand(c.id)}
						>
							{editor.expanded.has(c.id) ? '▾' : '▸'}
						</button>
					{:else}
						<span class="w-4 shrink-0"></span>
					{/if}
					<LayerActions shape={c}>
						<ItemButton
							hoverClass="hover:bg-[#343333]"
							on={editor.sel.has(c.id)}
							title={parentType !== 'subtract'
								? 'Click to select layer'
								: idx === 0
									? 'Base shape (click to select)'
									: 'Subtracted shape (click to select)'}
							onclick={(e) => editor.selectLayer(c.id, e.shiftKey)}
						>
							{@render thumb(c)}
							<span class="flex-1 truncate text-left">
								{parentType === 'subtract' ? `${idx === 0 ? 'base' : 'cut'} · ` : ''}{label(c)}
							</span>
						</ItemButton>
					</LayerActions>
				</div>
				{#if kidsOf(c) && editor.expanded.has(c.id)}
					{@render nested(kidsOf(c)!, depth + 1, c.type)}
				{/if}
			</div>
		{/each}
	</div>
{/snippet}

{#if list.length}
	{#each list as s (s.id)}
		<div
			data-id={s.id}
			class="relative {dragId === s.id ? 'opacity-40' : ''} {overId === s.id && dragId !== s.id
				? below
					? 'drop-after'
					: 'drop-before'
				: ''}"
			draggable="true"
			role="listitem"
			ondragstart={(e) => {
				dragId = s.id;
				if (e.dataTransfer) {
					e.dataTransfer.effectAllowed = 'move';
					e.dataTransfer.setData('text/plain', s.id);
				}
			}}
			ondragover={(e) => onDragOver(e, s.id)}
			ondragleave={(e) => {
				if (
					!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null) &&
					overId === s.id
				)
					overId = null;
			}}
			ondrop={onDrop}
			ondragend={resetDrag}
		>
			<div class="flex items-center gap-0.5">
				{#if kidsOf(s)}
					<button
						type="button"
						class="flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-0 text-[10px] text-mut hover:bg-[#343333] hover:text-ink"
						aria-label="Toggle children"
						aria-expanded={editor.expanded.has(s.id)}
						onclick={() => editor.toggleExpand(s.id)}
					>
						{editor.expanded.has(s.id) ? '▾' : '▸'}
					</button>
				{:else}
					<span class="w-4 shrink-0"></span>
				{/if}
				<LayerActions shape={s}>
					<ItemButton
						hoverClass="hover:bg-[#343333]"
						on={editor.sel.has(s.id)}
						title="Drag to reorder"
						onclick={(e) => editor.selectLayer(s.id, e.shiftKey)}
					>
						{@render thumb(s)}
						<span class="flex-1 truncate text-left">{label(s)}</span>
						{#if kidsOf(s)}
							<em class="text-mut not-italic">{s.children!.length}</em>
						{/if}
					</ItemButton>
				</LayerActions>
			</div>
		</div>
		{#if kidsOf(s) && editor.expanded.has(s.id)}
			<div class="ml-4 border-l border-line pl-1.5">
				{@render nested(kidsOf(s)!, 1, s.type)}
			</div>
		{/if}
	{/each}
{:else}
	<p class="my-1 text-mut">No shapes yet.</p>
{/if}
