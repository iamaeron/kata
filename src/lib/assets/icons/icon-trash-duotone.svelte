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
		d="M 6 7 L 18 7 L 18 14 L 18 15 C 18 16.86 18 17.8 17.7 18.53 C 17.29 19.51 16.51 20.29 15.53 20.7 C 14.8 21 13.86 21 12 21 C 10.14 21 9.2 21 8.47 20.7 C 7.49 20.29 6.71 19.51 6.3 18.53 C 6 17.8 6 16.86 6 15 L 6 14 L 6 7 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 3 7 L 21 7"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 8.5 7 L 8.5 6.2 C 8.5 5.08 8.5 4.52 8.72 4.09 C 8.91 3.72 9.22 3.41 9.59 3.22 C 10.02 3 10.58 3 11.7 3 L 12.3 3 C 13.42 3 13.98 3 14.41 3.22 C 14.78 3.41 15.09 3.72 15.28 4.09 C 15.5 4.52 15.5 5.08 15.5 6.2 L 15.5 7"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 14.17 12.12 L 14.17 15.87"
		transform="rotate(5 14.17 13.99)"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
		stroke-opacity="0.5"
	/>
	<path
		d="M 9.83 12.13 L 9.83 15.88"
		transform="rotate(355 9.83 14.01)"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
		stroke-opacity="0.5"
	/>
</svg>
