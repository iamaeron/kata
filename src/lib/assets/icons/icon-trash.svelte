<script lang="ts">
import type { SVGAttributes } from "svelte/elements";

let {
	size = 24,
	class: className = "",
	...rest
}: SVGAttributes<SVGSVGElement> & { size?: number } = $props();
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	class={className}
	{...rest}
>
	<path d="M 6 7 L 18 7 L 18 14 L 18 19 A 2 2 0 0 1 16 21 L 8 21 A 2 2 0 0 1 6 19 L 6 14 Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 3 7 L 21 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 8.5 7 L 8.5 5 A 2 2 0 0 1 10.5 3 L 13.5 3 A 2 2 0 0 1 15.5 5 L 15.5 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 13.84 12.12 L 13.84 15.87" transform="rotate(5 13.84 13.99)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 10.16 12.13 L 10.16 15.88" transform="rotate(355 10.16 14.01)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
</svg>
