<script lang="ts">
	import { editor } from '@/core/editor.svelte.ts';
	import { svgOf } from '@/core/geometry.ts';
	import Btn from './ui/Btn.svelte';

	const sizes = [16, 24, 32, 48, 64, 128];
	let open = $state(false);
</script>

<div class="relative inline-block" id="pv">
	<Btn
		id="pvbtn"
		onclick={() => (open = !open)}
		title="Preview icon at different sizes"
	>
		Preview
	</Btn>

	{#if open}
		<div
			class="absolute top-full left-0 mt-1.5 flex flex-col gap-1 min-w-[150px] bg-panel border border-line rounded p-1 shadow-xl z-50"
		>
			{#each sizes as n (n)}
				<Btn
					id={`pv${n}`}
					small
					onclick={() => {
						editor.size = n;
						open = false;
					}}
					class={[
						'flex items-center gap-2 w-full',
						editor.size === n ? 'border-acc bg-accbg text-acc' : ''
					].join(' ')}
				>
					<span class="shrink-0">{@html svgOf(editor.variant, n)}</span>
					<span class="text-mut text-xs">{n}</span>
					{#if editor.size === n}
						<span class="ml-auto text-[10px]">active</span>
					{/if}
				</Btn>
			{/each}
		</div>
	{/if}
</div>
