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
		d="M 6.5 19 C 3.75 19 2 17.2 2 14.75 C 2 12.4 3.75 10.5 6.1 10.3 C 6.55 6.9 8.8 4.75 12 4.75 C 15.2 4.75 17.55 7.1 17.9 10.25 C 20.3 10.4 22 12.25 22 14.65 C 22 17.15 20.15 19 17.5 19 L 12 19 L 6.5 19 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
