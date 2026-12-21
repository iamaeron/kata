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
		d="M 9.03 4.11 L 16.14 11.88 C 16.32 12.07 16.41 12.17 16.44 12.27 C 16.47 12.37 16.47 12.47 16.44 12.57 C 16.41 12.67 16.32 12.77 16.14 12.96 L 9.03 20.72 C 8.6 21.19 8.38 21.42 8.19 21.44 C 8.03 21.46 7.87 21.4 7.76 21.27 C 7.64 21.13 7.64 20.81 7.64 20.17 L 7.64 4.65 C 7.64 4.01 7.64 3.69 7.76 3.55 C 7.87 3.42 8.03 3.36 8.19 3.38 C 8.38 3.4 8.6 3.64 9.03 4.11 Z"
		transform="rotate(90 12.05 12.41)"
		fill="currentColor"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
