<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		on = false,
		title,
		onclick,
		children,
		hoverClass = 'hover:bg-bg'
	}: {
		on?: boolean;
		title?: string;
		onclick?: (e: MouseEvent) => void;
		children?: Snippet;
		hoverClass?: string;
	} = $props();
</script>

<button
	type="button"
	{title}
	data-active={on}
	{onclick}
	class="group flex w-full cursor-pointer items-center gap-2 rounded-lg p-[4px_6px] text-left [font:inherit] {on
		? 'bg-accbg text-acc shadow-[inset_0_0_1px_0_(--color-red-200)]'
		: `border-transparent bg-transparent ${hoverClass}`}"
>
	{@render children?.()}
</button>
