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
	<path d="M 5 9.5 L 11.19 9.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 5 5 L 11.19 5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 17.85 9.5 L 17.85 5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 14.85 6.5 L 17.85 9.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 20.85 6.5 L 17.85 9.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 6.37 14 L 12.15 14 L 17.79 14 A 1.01 1.01 0 0 1 18.62 14.44 L 20.68 17.42 A 1.01 1.01 0 0 1 19.85 19 L 4.01 19 A 1.01 1.01 0 0 1 3.22 17.36 L 5.58 14.38 A 1.01 1.01 0 0 1 6.37 14 Z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill-opacity="0.2" />
</svg>
