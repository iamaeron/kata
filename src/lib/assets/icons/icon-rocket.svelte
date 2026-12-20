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
	<g stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
		<path d="M 6.5 12.5 C 8 7 13 2.5 20.5 3.5 C 21.5 11 17 16 11.5 17.5 Z" />
		<circle cx="15" cy="9" r="2" />
		<path d="M 9 7 L 5.5 7.5 L 2.75 11 L 6.75 12" />
		<path d="M 17 15 L 16.5 18.5 L 13 21.25 L 12 17.25" />
		<path d="M 7.5 16.5 C 4.5 16.5 3 18 3 21 C 6 21 7.5 19.5 7.5 16.5 Z" />
	</g>
</svg>
