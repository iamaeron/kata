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
	<line
		x1="5"
		y1="12"
		x2="23"
		y2="12"
		transform="rotate(270 14 12)"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<rect
		x="-3.5"
		y="9.5"
		width="18"
		height="5"
		rx="2.5"
		transform="rotate(270 5.5 12)"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<ellipse
		cx="20.5"
		cy="20.5"
		rx="0.5"
		ry="0.5"
		transform="rotate(270 20.5 20.5)"
		fill="currentColor"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<ellipse
		cx="20.5"
		cy="3.5"
		rx="0.5"
		ry="0.5"
		transform="rotate(270 20.5 3.5)"
		fill="currentColor"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<ellipse
		cx="20.5"
		cy="11.92"
		rx="0.5"
		ry="0.5"
		transform="rotate(270 20.5 11.92)"
		fill="currentColor"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
