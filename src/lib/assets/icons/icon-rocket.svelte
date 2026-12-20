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
		d="M 20.06 4.29 C 21.61 8.68 19.91 12.64 16.1 15.89 C 14.26 17.45 12.35 18.08 10.65 18.08 L 6.27 13.7 C 6.27 12 6.9 10.09 8.46 8.25 C 11.71 4.44 15.67 2.74 20.06 4.29 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<ellipse
		cx="13.45"
		cy="10.9"
		rx="2"
		ry="2"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 9.61 6.74 C 6.69 6.29 4.99 7.42 4 8.98 L 6.48 11.17"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 17.61 15.74 C 18.33 17.31 17.2 19.01 15.64 20 L 13.45 17.52"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 6.4 14.35 C 5.32 16.02 5.5 17.35 6.03 18.35 C 7.11 18.84 8.54 19.01 10.34 18.01"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
