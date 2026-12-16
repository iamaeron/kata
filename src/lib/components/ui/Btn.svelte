<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		id,
		on = false,
		small = false,
		class: cls = '',
		type = 'button',
		title,
		disabled,
		hidden,
		onclick,
		children,
		...rest
	}: {
		id?: string;
		on?: boolean;
		small?: boolean;
		class?: string;
		type?: 'button' | 'submit';
		title?: string;
		disabled?: boolean;
		hidden?: boolean;
		onclick?: (e: MouseEvent) => void;
		children?: Snippet;
		[key: string]: unknown;
	} = $props();
</script>

<button
	{...rest}
	{id}
	{type}
	{title}
	{disabled}
	{hidden}
	{onclick}
	class="cursor-pointer rounded-md border [font:inherit] {small
		? 'px-2 py-0.5'
		: 'px-2.5 py-[5px]'} {on
		? 'border-acc bg-accbg text-acc'
		: 'border-line bg-panel text-inherit hover:border-acc'} {cls}"
>
	{@render children?.()}
</button>
