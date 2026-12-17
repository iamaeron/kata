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
	<path d="M 3 19 L 9 19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 7.06 5 L 12.26 5 L 16.94 5 A 1 1 0 0 1 17.64 5.29 L 20.68 8.29 A 1 1 0 0 1 19.98 10 L 4 10 A 1 1 0 0 1 3.3 8.29 L 6.36 5.29 A 1 1 0 0 1 7.06 5 Z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill-opacity="0.2" />
	<path d="M 3 14.5 L 9 14.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 17 19 L 17 14.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 20 17 L 17 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 14 17 L 17 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
</svg>
