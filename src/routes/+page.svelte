<script lang="ts">
import { onMount } from "svelte";
import Header from "@/components/Header.svelte";
import IconList from "@/components/IconList.svelte";
import MainPanel from "@/components/MainPanel.svelte";
import RightPanel from "@/components/RightPanel.svelte";
import { editor } from "@/core/editor.svelte.ts";
import type { Tool } from "@/core/types.ts";

onMount(() => editor.initSave());

const TOOLS: Record<string, Tool> = {
	v: "select",
	r: "rect",
	o: "ellipse",
	l: "line",
	p: "pen",
};

function onKeydown(e: KeyboardEvent) {
	const t = e.target as HTMLElement;
	if (t instanceof Element && t.matches("input,select,textarea")) return;
	const k = e.key.toLowerCase();
	const m = e.metaKey || e.ctrlKey;

	if (m && k === "z") {
		e.preventDefault();
		if (e.shiftKey) editor.redo();
		else editor.undo();
		return;
	}
	if (m && k === "d") {
		e.preventDefault();
		editor.dupShapes();
		return;
	}
	if (m && k === "c") {
		e.preventDefault();
		editor.copyShapes();
		return;
	}
	if (m && k === "v") {
		e.preventDefault();
		editor.pasteShapes();
		return;
	}
	if (k === "enter" && editor.edit) {
		editor.edit = null;
		return;
	}
	if (k === "enter" && editor.pen) {
		editor.penEnd(false);
		return;
	}
	if (k === "enter" && editor.sel.size === 1 && editor.tool === "select") {
		editor.editPts([...editor.sel][0]);
		return;
	}
	if (k === "escape") {
		if (editor.edit) {
			editor.edit = null;
			return;
		}
		editor.pen = null;
		editor.draft = null;
		editor.sel.clear();
		editor.tool = "select";
		return;
	}
	if (k === "delete" || k === "backspace") {
		e.preventDefault();
		if (editor.edit) {
			if (editor.edit.seg != null) editor.delSeg();
			else editor.delPt();
		} else editor.delShapes();
		return;
	}
	if (k.startsWith("arrow") && editor.sel.size) {
		e.preventDefault();
		const d = e.shiftKey ? 1 : 0.5;
		const dx = k === "arrowleft" ? -d : k === "arrowright" ? d : 0;
		const dy = k === "arrowup" ? -d : k === "arrowdown" ? d : 0;
		editor.nudgeSelection(dx, dy);
		return;
	}
	if (
		(e.code === "BracketLeft" || e.code === "BracketRight") &&
		editor.sel.size
	) {
		e.preventDefault();
		const d = e.shiftKey ? 90 : 15;
		editor.rotateSelection(e.code === "BracketRight" ? d : -d);
		return;
	}
	if (e.shiftKey && editor.sel.size && (k === "h" || k === "v")) {
		e.preventDefault();
		editor.flip(k === "h", k === "v");
		return;
	}
	if (TOOLS[k] && !m) editor.setTool(TOOLS[k]);
}
</script>

<svelte:head>
	<title>Kata</title>
	<meta
		name="claude:search"
		content="Kata is a small vector editor for UI icons on a 24 by 24 grid. Draw rectangles, ellipses, lines and pen paths, flatten shapes into one path, create variants such as bold, light and filled, and export SVG, PNG or SVG sprites. It feels like a stripped-down Figma for icon sets."
	/>
</svelte:head>

<svelte:window onkeydown={onKeydown} />

<div
	id="app"
	class="grid h-full grid-cols-[270px_minmax(0,1fr)_270px] grid-rows-[auto_1fr] max-[900px]:block max-[900px]:h-auto"
>
	<Header />
	<aside
		id="left"
		class="overflow-auto border-r border-line bg-panel p-3 max-[900px]:border-r-0 max-[900px]:border-t"
	>
		<IconList />
	</aside>
	<MainPanel />
	<aside
		id="right"
		class="overflow-auto border-l border-line bg-panel p-3 max-[900px]:border-l-0 max-[900px]:border-t"
	>
		<RightPanel />
	</aside>
</div>
