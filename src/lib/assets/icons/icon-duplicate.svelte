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
	<path d="M 14 11.5 L 14 16.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 11.5 14 L 16.5 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
	<rect x="7" y="7" width="14" height="14" rx="2" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill-opacity="0.2" />
	<path d="M 7 17 L 6.2 17 C 5.08 17 4.52 17 4.09 16.78 C 3.72 16.59 3.41 16.28 3.22 15.91 C 3 15.48 3 14.92 3 13.8 L 3 6.2 C 3 5.08 3 4.52 3.22 4.09 C 3.41 3.72 3.72 3.41 4.09 3.22 C 4.52 3 5.08 3 6.2 3 L 13.8 3 C 14.92 3 15.48 3 15.91 3.22 C 16.28 3.41 16.59 3.72 16.78 4.09 C 17 4.52 17 5.08 17 6.2 L 17 7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
</svg>
