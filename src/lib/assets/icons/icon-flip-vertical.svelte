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
		d="M 18.62 10 L 5.42 10 C 4.58 10 4.16 10 3.84 9.84 C 3.56 9.69 3.33 9.46 3.18 9.18 C 3.02 8.86 3.02 8.44 3.02 7.6 L 3.02 5.4 C 3.02 4.56 3.02 4.14 3.18 3.82 C 3.33 3.54 3.56 3.31 3.84 3.16 C 4.16 3 4.58 3 5.42 3 L 8.93 3 C 11.13 3 12.23 3 13.27 3.22 C 14.38 3.46 15.44 3.89 16.4 4.48 C 17.31 5.04 18.1 5.8 19.69 7.32 C 20.52 8.12 20.94 8.51 20.99 8.85 C 21.04 9.21 20.9 9.57 20.61 9.79 C 20.34 10 19.77 10 18.62 10 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 18.61 14.02 L 5.42 14.02 C 4.58 14.02 4.16 14.02 3.84 14.18 C 3.56 14.33 3.33 14.56 3.18 14.84 C 3.02 15.16 3.02 15.58 3.02 16.42 L 3.02 18.6 C 3.02 19.44 3.02 19.86 3.18 20.18 C 3.33 20.46 3.56 20.69 3.84 20.84 C 4.16 21 4.58 21 5.42 21 L 8.95 21 C 11.14 21 12.23 21 13.27 20.78 C 14.38 20.54 15.44 20.11 16.41 19.52 C 17.31 18.96 18.1 18.21 19.68 16.7 C 20.52 15.9 20.93 15.51 20.98 15.17 C 21.04 14.81 20.89 14.45 20.61 14.23 C 20.34 14.02 19.76 14.02 18.61 14.02 Z"
		transform="rotate(359.86 12.01 17.51)"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
		stroke-opacity="0.5"
	/>
</svg>
