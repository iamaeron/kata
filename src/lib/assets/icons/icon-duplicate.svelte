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
		d="M 14 10.75 L 14 17.25"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 10.75 14 L 17.25 14"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 13.4 7 L 14.6 7 C 16.84 7 17.96 7 18.82 7.44 C 19.57 7.82 20.18 8.43 20.56 9.18 C 21 10.04 21 11.16 21 13.4 L 21 14.6 C 21 16.84 21 17.96 20.56 18.82 C 20.18 19.57 19.57 20.18 18.82 20.56 C 17.96 21 16.84 21 14.6 21 L 13.4 21 C 11.16 21 10.04 21 9.18 20.56 C 8.43 20.18 7.82 19.57 7.44 18.82 C 7 17.96 7 16.84 7 14.6 L 7 13.4 C 7 11.16 7 10.04 7.44 9.18 C 7.82 8.43 8.43 7.82 9.18 7.44 C 10.04 7 11.16 7 13.4 7 Z"
		fill="currentColor"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
		fill-opacity="0.2"
	/>
	<path
		d="M 7 17 A 4 4 0 0 1 3 13 L 3 9.4 C 3 7.16 3 6.04 3.44 5.18 C 3.82 4.43 4.43 3.82 5.18 3.44 C 6.04 3 7.16 3 9.4 3 L 13 3 A 4 4 0 0 1 17 7"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
