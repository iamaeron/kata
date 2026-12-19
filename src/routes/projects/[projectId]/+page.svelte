<script lang="ts">
	import EditorWorkspace from '@/components/EditorWorkspace.svelte';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

{#key data.snapshot.project.id}<EditorWorkspace
		snapshot={data.snapshot}
		userId={data.user!.id}
	/>{/key}
