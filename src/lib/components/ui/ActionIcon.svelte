<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	let {
		children,
		label,
		type = 'button',
		class: cls = '',
		...rest
	}: HTMLButtonAttributes & {
		children?: Snippet;
		label?: string;
	} = $props();
</script>

<button
	{type}
	aria-label={label}
	title={label}
	{...rest}
	class="inline-flex aspect-square size-7 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-[#2a2929] p-0 text-inherit [font:inherit] hover:bg-[#343333] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-acc active:bg-accbg disabled:cursor-default disabled:opacity-50 {cls}"
>
	{@render children?.()}
</button>
