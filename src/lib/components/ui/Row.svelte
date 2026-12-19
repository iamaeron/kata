<script lang="ts">
	import type { Snippet } from 'svelte';

	let { label, children }: { label: string; children?: Snippet } = $props();
</script>

<div class="my-1 flex items-center gap-1.5">
	<span class="w-16 shrink-0 text-mut">{label}</span>
	{@render children?.()}
</div>
