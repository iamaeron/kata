<script lang="ts">
import { editor } from "@/core/editor.svelte.ts";
import Btn from "./ui/Btn.svelte";

const tools = [
	{ t: "select" as const, label: "Select", title: "Select and move (V)" },
	{ t: "rect" as const, label: "Rectangle", title: "Rectangle (R)" },
	{ t: "ellipse" as const, label: "Ellipse", title: "Ellipse (O)" },
	{ t: "line" as const, label: "Line", title: "Line (L)" },
	{
		t: "pen" as const,
		label: "Pen",
		title: "Pen: click points, double-click or Enter to finish (P)",
	},
];
</script>

<header
	class="col-span-full flex flex-wrap items-center gap-2 border-b border-line bg-panel px-3 py-2"
>
	<span class="mr-2.5 text-[15px] font-bold">Kata</span>
	{#each tools as tool (tool.t)}
		<Btn on={editor.tool === tool.t} title={tool.title} onclick={() => editor.setTool(tool.t)}
			>{tool.label}</Btn
		>
	{/each}
	<label
		>Snap <select
			id="snap"
			value={String(editor.step)}
			onchange={(e) => (editor.step = +e.currentTarget.value)}
		>
			<option value="1">Grid lines</option>
			<option value=".5">Half units</option>
			<option value="0">Off</option>
		</select></label
	>
	<label
		><input
			id="keys"
			type="checkbox"
			checked={editor.keys}
			onchange={(e) => (editor.keys = e.currentTarget.checked)}
		/>
		Keylines</label
	>
	<span class="flex-1"></span>
	<Btn
		id="flat"
		title="Merge the selected shapes (or all shapes) into one path"
		onclick={() => editor.flatten()}>Flatten</Btn
	>
	<Btn
		id="subtract"
		title="First selected shape is the base; the rest are cut from it"
		onclick={() => editor.subtract()}>Subtract</Btn
	>
	<Btn id="undo" onclick={() => editor.undo()}>Undo</Btn>
	<Btn id="redo" onclick={() => editor.redo()}>Redo</Btn>
</header>
