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
		d="M 19.01 5 C 20.09 6.08 20.63 6.62 20.84 7.24 C 21.05 7.83 21.05 8.47 20.84 9.06 C 20.63 9.68 20.09 10.22 19.01 11.3 L 11.24 19.02 C 10.17 20.08 9.63 20.62 9.02 20.83 C 8.43 21.03 7.79 21.03 7.2 20.83 C 6.59 20.62 6.05 20.09 4.98 19.02 C 3.89 17.94 3.35 17.4 3.14 16.78 C 2.94 16.19 2.94 15.55 3.14 14.96 C 3.35 14.34 3.89 13.8 4.98 12.72 L 12.75 5 C 13.82 3.94 14.36 3.4 14.97 3.19 C 15.56 2.99 16.2 2.99 16.79 3.19 C 17.4 3.4 17.94 3.94 19.01 5 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<line
		x1="14.99"
		y1="15.01"
		x2="11.99"
		y2="12.01"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<line
		x1="18.25"
		y1="12.01"
		x2="16"
		y2="9.76"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<line
		x1="11.99"
		y1="18.25"
		x2="9.74"
		y2="16"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
