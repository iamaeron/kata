<script lang="ts">
	import { editor } from '@/core/editor.svelte.ts';
	import AddVariantMenu from './AddVariantMenu.svelte';
	import Btn from './ui/Btn.svelte';
	import Canvas from './Canvas.svelte';
	import PreviewStrip from './PreviewStrip.svelte';
	import VariantTabs from './VariantTabs.svelte';
</script>

<main class="flex min-w-0 flex-col items-center overflow-auto p-3">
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
			<input
				id="vname"
				aria-label="Variant name"
				class="box-content w-[100px]"
				value={editor.variant.name}
				onchange={(e) => editor.renameVariant(e.currentTarget.value)}
			/>
			<AddVariantMenu />
			<Btn id="delv" onclick={() => editor.removeVariant()}>Remove</Btn>
		</div>
		<Canvas />
		<VariantTabs />
	</div>
</main>
