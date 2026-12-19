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
		d="M 19.5 7.61 L 5.55 3.71 A 1.5 1.5 0 0 0 3.7 5.56 L 7.58 19.61 A 2 2 0 0 0 11.33 19.91 L 14 14 L 19.79 11.35 A 2 2 0 0 0 19.5 7.61 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
