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
		d="M 3 12.05 L 3.02 11.95 A 9.23 9.23 0 0 1 21 11.94 L 20.98 12.04 A 9.23 9.23 0 0 1 3 12.05 Z"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
	<ellipse
		cx="12"
		cy="12"
		rx="2"
		ry="2"
		fill="currentColor"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
