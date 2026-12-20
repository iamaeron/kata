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
		rx="5"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 21 15.12 L 17.81 12.46 C 16.82 11.63 16.32 11.22 15.77 11.08 C 15.29 10.96 14.78 10.98 14.32 11.15 C 13.78 11.34 13.33 11.79 12.42 12.7 L 11.62 13.5 C 11.32 13.8 11.17 13.95 11.02 14.06 C 10.37 14.52 9.52 14.6 8.79 14.28 C 8.62 14.2 8.45 14.08 8.1 13.85 C 7.89 13.71 7.79 13.65 7.69 13.6 C 7.26 13.4 6.76 13.41 6.34 13.64 C 6.24 13.69 6.14 13.76 5.95 13.91 L 3 16.12"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<ellipse
		cx="8"
		cy="8"
		rx="1"
		ry="1"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
