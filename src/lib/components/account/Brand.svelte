<script lang="ts">
	let { href = '/' }: { href?: string } = $props();
</script>

<a {href} class="brand" aria-label="Kata home">
	<svg width="25" height="25" viewBox="0 0 24 24" fill="none" aria-hidden="true">
		<path
			d="M5 4v16M19 4 9 12l10 8"
			stroke="currentColor"
			stroke-width="3"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	</svg>
	<span>kata<span class="brand-dot">.</span></span>
</a>

<style>
	.brand {
		display: inline-flex;
		align-items: center;
		gap: 9px;
		color: var(--ink);
		text-decoration: none;
		font-size: 23px;
		font-weight: 650;
		letter-spacing: -1px;
	}
	.brand-dot {
		color: var(--acc);
	}
</style>
