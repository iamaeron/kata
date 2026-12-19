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
		d="M 10 5.4 L 10 18.6 C 10 19.44 10 19.86 9.84 20.18 C 9.69 20.46 9.46 20.69 9.18 20.84 C 8.86 21 8.44 21 7.6 21 L 5.4 21 C 4.56 21 4.14 21 3.82 20.84 C 3.54 20.69 3.31 20.46 3.16 20.18 C 3 19.86 3 19.44 3 18.6 L 3 15.09 C 3 12.89 3 11.79 3.22 10.75 C 3.46 9.64 3.89 8.58 4.48 7.62 C 5.04 6.71 5.8 5.92 7.32 4.33 C 8.12 3.5 8.51 3.08 8.85 3.03 C 9.21 2.98 9.57 3.12 9.79 3.41 C 10 3.68 10 4.25 10 5.4 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 14 5.4 L 14 18.6 C 14 19.44 14 19.86 14.16 20.18 C 14.31 20.46 14.54 20.69 14.82 20.84 C 15.14 21 15.56 21 16.4 21 L 18.6 21 C 19.44 21 19.86 21 20.18 20.84 C 20.46 20.69 20.69 20.46 20.84 20.18 C 21 19.86 21 19.44 21 18.6 L 21 15.09 C 21 12.89 21 11.79 20.78 10.75 C 20.54 9.64 20.11 8.58 19.52 7.62 C 18.96 6.71 18.2 5.92 16.68 4.33 C 15.88 3.5 15.49 3.08 15.15 3.03 C 14.79 2.98 14.43 3.12 14.21 3.41 C 14 3.68 14 4.25 14 5.4 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
		stroke-opacity="0.5"
	/>
</svg>
