<script lang="ts">
	import { cn } from 'cn';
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
	class={cn(
		'cursor-pointer rounded-md border-0 [font:inherit] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc disabled:cursor-default disabled:opacity-50',
		small ? 'px-2 py-0.5' : 'px-2.5 py-[5px]',
		on ? 'bg-accbg text-acc' : 'bg-[#2a2929] text-inherit hover:bg-[#343333]',
		cls
	)}
	// class="cursor-pointer rounded-md border-0 [font:inherit] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc disabled:cursor-default disabled:opacity-50 {small
	// 	? 'px-2 py-0.5'
	// 	: 'px-2.5 py-[5px]'} {on
	// 	? 'bg-accbg text-acc'
	// 	: 'bg-[#2a2929] text-inherit hover:bg-[#343333]'} {cls}"
>
	{@render children?.()}
</button>
