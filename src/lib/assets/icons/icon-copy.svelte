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
		d="M 15 16 L 15 16.2 C 15 17.88 15 18.72 14.67 19.36 C 14.39 19.93 13.93 20.39 13.36 20.67 C 12.72 21 11.88 21 10.2 21 L 7.8 21 C 6.12 21 5.28 21 4.64 20.67 C 4.07 20.39 3.61 19.93 3.33 19.36 C 3 18.72 3 17.88 3 16.2 L 3 12.8 C 3 11.12 3 10.28 3.33 9.64 C 3.61 9.07 4.07 8.61 4.64 8.33 C 5.28 8 6.12 8 7.8 8 L 9 8"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 13.8 3 L 16.2 3 C 17.88 3 18.72 3 19.36 3.33 C 19.93 3.61 20.39 4.07 20.67 4.64 C 21 5.28 21 6.12 21 7.8 L 21 11.2 C 21 12.88 21 13.72 20.67 14.36 C 20.39 14.93 19.93 15.39 19.36 15.67 C 18.72 16 17.88 16 16.2 16 L 13.8 16 C 12.12 16 11.28 16 10.64 15.67 C 10.07 15.39 9.61 14.93 9.33 14.36 C 9 13.72 9 12.88 9 11.2 L 9 7.8 C 9 6.12 9 5.28 9.33 4.64 C 9.61 4.07 10.07 3.61 10.64 3.33 C 11.28 3 12.12 3 13.8 3 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
