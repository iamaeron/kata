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
	<rect
		x="3"
		y="3"
		width="18"
		height="18"
		rx="3"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 12 3 L 12 21 M 3 12 L 21 12"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 7.5 5.75 L 7.5 9.25 M 5.75 7.5 L 9.25 7.5"
		fill="none"
		stroke="currentColor"
		stroke-width="1.25"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<ellipse
		cx="16.5"
		cy="7.5"
		rx="1.25"
		ry="1.25"
		fill="none"
		stroke="currentColor"
		stroke-width="1.25"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 7.5 14.75 L 9.5 18.25 L 5.5 18.25 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="1.25"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 16.5 14.5 L 18.5 16.5 L 16.5 18.5 L 14.5 16.5 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="1.25"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
