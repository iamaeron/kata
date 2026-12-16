<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		on = false,
		title,
		onclick,
		children
	}: {
		on?: boolean;
		title?: string;
		onclick?: (e: MouseEvent) => void;
		children?: Snippet;
	} = $props();
</script>

<button
	type="button"
	{title}
	{onclick}
	class="flex cursor-pointer items-center gap-2 rounded-md border p-[4px_6px] text-left [font:inherit] {on
		? 'border-acc bg-accbg text-acc'
		: 'border-transparent bg-transparent hover:bg-bg'}"
>
	{@render children?.()}
</button>
