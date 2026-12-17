<script lang="ts">
	import { editor } from '@/core/editor.svelte.ts';
	import Canvas from './Canvas.svelte';
	import PreviewStrip from './PreviewStrip.svelte';
</script>

<main class="flex min-h-0 w-full min-w-0 flex-1 flex-col items-center overflow-auto p-3">
	<div class="my-auto flex w-full flex-col items-center gap-3">
		<div id="bar" class="flex w-[min(100%,600px)] flex-wrap items-center gap-1.5">
			<input
				id="iname"
				aria-label="Icon name"
				class="box-content w-[110px] font-bold"
				value={editor.icon.name}
				onchange={(e) => editor.renameIcon(e.currentTarget.value)}
			/>
			<PreviewStrip />
		</div>
		<Canvas />
	</div>
</main>
