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
		d="M 3.81 11 L 10 11"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
		stroke-opacity="0.5"
	/>
	<path
		d="M 3.81 6.5 L 10 6.5"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
		stroke-opacity="0.5"
	/>
	<path
		d="M 17 11 L 17 4"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 14 8 L 17 11"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 20 8 L 17 11"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 6.73 15 L 12.12 15 L 17.16 15 C 17.37 15 17.47 15 17.57 15.01 C 17.87 15.05 18.16 15.18 18.38 15.39 C 18.45 15.45 18.52 15.53 18.66 15.69 C 19.38 16.55 19.74 16.98 19.87 17.31 C 20.05 17.81 20.03 18.36 19.8 18.84 C 19.58 19.32 19.17 19.7 18.67 19.88 C 18.34 20 17.78 20 16.66 20 L 7.26 20 C 6.18 20 5.64 20 5.3 19.88 C 4.3 19.51 3.77 18.43 4.08 17.41 C 4.18 17.08 4.51 16.64 5.16 15.78 C 5.3 15.6 5.37 15.51 5.44 15.43 C 5.67 15.21 5.96 15.06 6.28 15.02 C 6.39 15 6.5 15 6.73 15 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
