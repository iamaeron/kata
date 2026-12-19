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
		d="M 7 16 A 4 4 0 0 1 3 12 L 3 9.4 C 3 7.16 3 6.04 3.44 5.18 C 3.82 4.43 4.43 3.82 5.18 3.44 C 6.04 3 7.16 3 9.4 3 L 12 3 A 4 4 0 0 1 16 7"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 16 9.6 L 16 7 C 16.93 7 17.39 7 17.78 7.08 C 19.37 7.39 20.61 8.63 20.92 10.22 C 21 10.61 21 11.07 21 12 L 21 14 L 21 14.6 C 21 16.84 21 17.96 20.56 18.82 C 20.18 19.57 19.57 20.18 18.82 20.56 C 17.96 21 16.84 21 14.6 21 L 12 21 C 11.07 21 10.61 21 10.22 20.92 C 8.63 20.61 7.39 19.37 7.08 17.78 C 7 17.39 7 16.93 7 16 L 9.6 16 C 11.84 16 12.96 16 13.82 15.56 C 14.57 15.18 15.18 14.57 15.56 13.82 C 16 12.96 16 11.84 16 9.6 Z"
		fill="currentColor"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
		fill-opacity="0.2"
	/>
</svg>
