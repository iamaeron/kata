<script lang="ts">
	import type { SVGAttributes } from 'svelte/elements';

	let {
		size = 32,
		class: className = '',
		...rest
	}: SVGAttributes<SVGSVGElement> & { size?: number } = $props();
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	width={size}
	height={size}
	viewBox="0 0 32 32"
	fill="none"
	class={className}
	{...rest}
>
	<rect
		x="9.88"
		y="2.39"
		width="12.13"
		height="27.14"
		rx="3.75"
		transform="rotate(45 15.94 15.96)"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<line
		x1="14"
		y1="25"
		x2="10"
		y2="21"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 17.89 21 L 15.89 19"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<line
		x1="21.89"
		y1="17.99"
		x2="17.89"
		y2="13.99"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 25 13.99 L 23 11.99"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
