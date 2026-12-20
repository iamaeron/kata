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
		d="M 16.2 9 L 14.91 9 C 14.58 9 14.41 9 14.26 8.95 C 14.13 8.91 14.01 8.84 13.91 8.75 C 13.79 8.65 13.7 8.51 13.53 8.22 L 11.47 4.78 C 11.3 4.49 11.21 4.35 11.09 4.25 C 10.99 4.16 10.87 4.09 10.74 4.05 C 10.59 4 10.42 4 10.09 4 L 7.8 4 C 6.12 4 5.28 4 4.64 4.33 C 4.07 4.61 3.61 5.07 3.33 5.64 C 3 6.28 3 7.12 3 8.8 L 3 15.2 C 3 16.88 3 17.72 3.33 18.36 C 3.61 18.93 4.07 19.39 4.64 19.67 C 5.28 20 6.12 20 7.8 20 L 16.2 20 C 17.88 20 18.72 20 19.36 19.67 C 19.93 19.39 20.39 18.93 20.67 18.36 C 21 17.72 21 16.88 21 15.2 L 21 13.8 C 21 12.12 21 11.28 20.67 10.64 C 20.39 10.07 19.93 9.61 19.36 9.33 C 18.72 9 17.88 9 16.2 9 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
