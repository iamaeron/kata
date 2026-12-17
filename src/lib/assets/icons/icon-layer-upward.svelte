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
		d="M 4 17.5 L 10 17.5"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
		stroke-opacity="0.5"
	/>
	<path
		d="M 4 13 L 10 13"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
		stroke-opacity="0.5"
	/>
	<path
		d="M 17 20 L 17 13.5"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 20 16 L 17 13"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 14 16 L 17 13"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 6.88 4 L 12.24 4 L 17.16 4 C 17.38 4 17.49 4 17.59 4.01 C 17.89 4.06 18.17 4.19 18.4 4.4 C 18.47 4.47 18.54 4.55 18.68 4.71 C 19.39 5.57 19.74 6 19.86 6.33 C 20.23 7.37 19.69 8.5 18.66 8.88 C 18.33 9 17.77 9 16.66 9 L 7.39 9 C 6.27 9 5.71 9 5.38 8.88 C 4.34 8.5 3.81 7.35 4.18 6.32 C 4.3 5.98 4.66 5.56 5.38 4.7 C 5.52 4.54 5.59 4.46 5.66 4.39 C 5.89 4.19 6.17 4.05 6.47 4.01 C 6.57 4 6.67 4 6.88 4 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
