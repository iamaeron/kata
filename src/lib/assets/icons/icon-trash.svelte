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
	<path d="M 6 7 L 18 7 L 18 14 L 18 17.8 C 18 18.92 18 19.48 17.78 19.91 C 17.59 20.28 17.28 20.59 16.91 20.78 C 16.48 21 15.92 21 14.8 21 L 9.2 21 C 8.08 21 7.52 21 7.09 20.78 C 6.72 20.59 6.41 20.28 6.22 19.91 C 6 19.48 6 18.92 6 17.8 L 6 14 L 6 7 Z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill-opacity="0.2" />
	<path d="M 3 7 L 21 7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 8.5 7 L 8.5 6.2 C 8.5 5.08 8.5 4.52 8.72 4.09 C 8.91 3.72 9.22 3.41 9.59 3.22 C 10.02 3 10.58 3 11.7 3 L 12.3 3 C 13.42 3 13.98 3 14.41 3.22 C 14.78 3.41 15.09 3.72 15.28 4.09 C 15.5 4.52 15.5 5.08 15.5 6.2 L 15.5 7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 14.17 12.12 L 14.17 15.87" transform="rotate(5 14.17 13.99)" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 9.83 12.13 L 9.83 15.88" transform="rotate(355 9.83 14.01)" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
</svg>
