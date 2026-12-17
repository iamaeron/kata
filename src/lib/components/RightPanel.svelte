<script lang="ts">
import IconLayerDownward from "@/assets/icons/icon-layer-downward.svelte";
import IconLayerUpward from "@/assets/icons/icon-layer-upward.svelte";
import IconSubtract from "@/assets/icons/icon-subtract.svelte";
import { editor } from "@/core/editor.svelte.ts";
import ExportPanel from "./ExportPanel.svelte";
import LayerList from "./LayerList.svelte";
import PropsPanel from "./PropsPanel.svelte";
import ActionIcon from "./ui/ActionIcon.svelte";
import Btn from "./ui/Btn.svelte";
</script>

<div class="space-y-6">
	<div id="props"><PropsPanel />
</div>
<h3 class="mb-1.5 mt-3.5 text-[13px] font-bold first:mt-0">Layers</h3>
<div class="mb-1.5 flex flex-wrap gap-1">
	<ActionIcon id="fwd" onclick={() => editor.order(true)} class='text-zinc-400 hover:text-white'>
		<IconLayerUpward size={22} />
	</ActionIcon>
	<ActionIcon id="bwd" onclick={() => editor.order(false)} class='text-zinc-400 hover:text-white'><IconLayerDownward size={22} /></ActionIcon>
	<ActionIcon
		id="sub"
		title="Subtract the upper selected shapes from the bottom one"
		onclick={() => editor.subtract()} class='text-zinc-400 hover:text-white'>
		<IconSubtract size={22} /></ActionIcon
	>
	<Btn
		id="epts"
		small
		title="Edit the points of the selected shape (double-click or Enter)"
		onclick={() => {
			if (editor.sel.size === 1) editor.editPts([...editor.sel][0]);
			else editor.msg('Select one shape to edit its points.');
		}}>Edit points</Btn
	>
	<Btn id="dup" small onclick={() => editor.dupShapes()}>Duplicate</Btn>
	<Btn id="del" small onclick={() => editor.delShapes()}>Delete</Btn>
	<Btn
		id="fiph"
		small
		title="Flip horizontal (Shift+H)"
		onclick={() => editor.flip(true, false)}>Flip H</Btn
	>
	<Btn
		id="fipv"
		small
		title="Flip vertical (Shift+V)"
		onclick={() => editor.flip(false, true)}>Flip V</Btn
	>
	<Btn
		id="sgrid"
		small
		title="Snap the selected shapes (or all) onto the grid lines"
		onclick={() => editor.snapShapes()}>Snap to grid</Btn
	>
</div>
<div id="layers" class="flex max-h-[280px] flex-col gap-0.5 overflow-auto pr-0.5"><LayerList /></div>
<h3 class="mb-1.5 mt-3.5 text-[13px] font-bold first:mt-0">Export</h3>
<ExportPanel />

</div>