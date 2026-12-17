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
		d="M 16.32 10.47 L 12.29 9.2 C 10.88 8.76 10.18 8.54 9.7 8.71 C 9.29 8.86 8.96 9.19 8.81 9.6 C 8.63 10.08 8.84 10.78 9.27 12.19 L 10.54 16.37 C 11.32 18.91 11.7 20.18 12.2 20.57 C 12.95 21.16 14.01 21.13 14.73 20.52 C 15.21 20.11 15.54 18.82 16.21 16.25 C 18.86 15.52 20.18 15.16 20.59 14.62 C 21.12 13.93 21.14 12.97 20.63 12.26 C 20.24 11.7 18.93 11.29 16.32 10.47 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 12.42 4.65 A 5.5 5.5 315.45 1 0 4.58 12.35 L 4.58 12.35"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
		stroke-opacity="0.5"
	/>
</svg>
