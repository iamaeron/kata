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
		d="M 12 3 A 9 9 0 0 1 21 12 L 21 19.36 A 1.64 1.64 0 0 1 19.36 21 L 15.55 21 A 0.55 0.55 0 0 1 15 20.45 L 15 16 L 15 12.98 A 2.98 2.98 0 0 0 12.02 10 A 2.98 2.98 0 0 0 9.04 12.98 L 9.04 16 L 9.04 20.45 A 0.55 0.55 0 0 1 8.49 21 L 4.64 21 A 1.64 1.64 0 0 1 3 19.36 L 3 12 A 9 9 0 0 1 12 3 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 4 16 L 8.15 16"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
		stroke-opacity="0.5"
	/>
	<line
		x1="15"
		y1="16"
		x2="21"
		y2="16"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
		stroke-opacity="0.5"
	/>
</svg>
