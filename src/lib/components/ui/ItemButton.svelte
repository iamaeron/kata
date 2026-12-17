<script lang="ts">
import type { Snippet } from "svelte";

let {
	on = false,
	title,
	onclick,
	children,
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
	data-active={on}
	{onclick}
	class="group flex w-full cursor-pointer items-center gap-2 rounded-lg border p-[4px_6px] text-left [font:inherit] {on
		? 'border-acc shadow-[inset_0_0_1px_0_(--color-red-200)] bg-accbg text-acc'
		: 'border-transparent bg-transparent hover:bg-bg'}"
>
	{@render children?.()}
</button>
