<script lang="ts">
	let { size = 24 }: { size?: number } = $props();
</script>

<g
	fill="none"
	stroke="var(--key)"
	stroke-width=".07"
	pointer-events="none"
	transform={`scale(${size / 24})`}
>
	<path
		d="M0 0H24V24H0Z M2 2V22H22V2Z"
		fill="var(--key)"
		fill-opacity=".14"
		fill-rule="evenodd"
		stroke="none"
	/>
	<circle cx="12" cy="12" r="10" />
	<rect x="3" y="3" width="18" height="18" />
	<rect x="4" y="2" width="16" height="20" />
	<rect x="2" y="4" width="20" height="16" />
	<path d="M2 2L22 22M22 2L2 22" />
</g>
