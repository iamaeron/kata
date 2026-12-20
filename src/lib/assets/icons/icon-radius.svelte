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
		d="M 7 3 L 6.6 3 C 5.34 3 4.71 3 4.23 3.25 C 3.81 3.46 3.46 3.81 3.25 4.23 C 3 4.71 3 5.34 3 6.6 L 3 7"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 17 3 L 17.4 3 C 18.66 3 19.29 3 19.77 3.25 C 20.19 3.46 20.54 3.81 20.75 4.23 C 21 4.71 21 5.34 21 6.6 L 21 7"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 17 21 L 17.4 21 C 18.66 21 19.29 21 19.77 20.75 C 20.19 20.54 20.54 20.19 20.75 19.77 C 21 19.29 21 18.66 21 17.4 L 21 17"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<path
		d="M 7 21 L 6.6 21 C 5.34 21 4.71 21 4.23 20.75 C 3.81 20.54 3.46 20.19 3.25 19.77 C 3 19.29 3 18.66 3 17.4 L 3 17"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
