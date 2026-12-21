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
	<path d="M 6.5 12.5 L 3.2 11.18 C 3 11.1 2.87 10.98 3.06 10.74 L 5.23 7.98 C 5.45 7.7 5.67 7.53 6.05 7.48 L 8.72 7.12 C 9.1 7.07 9.35 7.23 9.61 6.97 C 10.11 6.46 10.66 5.98 11.25 5.56 C 13.63 3.88 16.75 3 20.5 3.5 C 21 7.25 20.12 10.37 18.44 12.75 C 18.02 13.34 17.54 13.89 17.03 14.39 C 16.77 14.65 16.93 14.9 16.88 15.28 L 16.52 17.95 C 16.47 18.33 16.3 18.55 16.02 18.77 L 13.26 20.94 C 13.02 21.13 12.9 21 12.82 20.8 L 11.5 17.5 Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
	<ellipse cx="15" cy="9" rx="2" ry="2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
	<path d="M 7.5 13.5 C 4.5 14.5 3 17 3 21 C 7 21 9.5 19.5 10.5 16.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
</svg>
