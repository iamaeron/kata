<script lang="ts">
	import type { SVGAttributes } from 'svelte/elements';

	let {
		size = 24,
		class: className = '',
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
	<path
		d="M 13 6 L 11.28 7.41 A 6.23 6.23 0 0 1 7.34 8.81 L 5 8.81 A 2 2 0 0 0 3 10.81 L 3 21 L 13.19 21 A 2 2 0 0 0 15.19 19 L 15.19 16.66 A 6.23 6.23 0 0 1 16.59 12.72 L 18 11"
		fill="none"
		stroke="currentColor"
		stroke-width="1.8"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 3 21 L 8 16"
		fill="none"
		stroke="currentColor"
		stroke-width="1.8"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<ellipse
		cx="9"
		cy="15"
		rx="1"
		ry="1"
		fill="currentColor"
		stroke="currentColor"
		stroke-width="1.8"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 15 3 L 21 9 L 19 12 L 12 5 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="1.8"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
