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
		d="M 16.2 7.42 L 13.45 7.42 C 12.92 7.42 12.65 7.42 12.4 7.36 C 12.18 7.3 11.97 7.2 11.78 7.08 C 11.57 6.93 11.4 6.73 11.04 6.33 L 9.92 5.05 C 9.6 4.69 9.45 4.51 9.26 4.38 C 9.05 4.22 8.8 4.11 8.55 4.05 C 8.32 4 8.08 4 7.61 4 C 6.11 4 5.36 4 4.77 4.26 C 4.1 4.56 3.56 5.1 3.26 5.77 C 3 6.36 3 7.11 3 8.61 L 3 15.2 C 3 16.88 3 17.72 3.33 18.36 C 3.61 18.93 4.07 19.39 4.64 19.67 C 5.28 20 6.12 20 7.8 20 L 16.2 20 C 17.88 20 18.72 20 19.36 19.67 C 19.93 19.39 20.39 18.93 20.67 18.36 C 21 17.72 21 16.88 21 15.2 L 21 12.22 C 21 10.54 21 9.7 20.67 9.06 C 20.39 8.49 19.93 8.03 19.36 7.75 C 18.72 7.42 17.88 7.42 16.2 7.42 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
