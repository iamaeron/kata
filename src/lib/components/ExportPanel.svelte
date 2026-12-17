<script lang="ts">
	import { editor } from '@/core/editor.svelte.ts';
	import Btn from './ui/Btn.svelte';
	import Row from './ui/Row.svelte';
	import SelectField from './ui/SelectField.svelte';

	const sizes = [16, 24, 32, 48, 64, 128, 256, 512];
	const sizeOptions = sizes.map((n) => ({ value: String(n), label: String(n) }));
</script>

<Row label="Size">
	<SelectField
		id="size"
		class="w-0 flex-1"
		ariaLabel="Export size"
		value={String(editor.size)}
		options={sizeOptions}
		onChange={(value) => (editor.size = +value)}
	/>
</Row>
<Row label="PNG color">
	<input
		id="pcol"
		type="color"
		value={editor.pngColor}
		onchange={(e) => (editor.pngColor = e.currentTarget.value)}
	/>
</Row>
<div class="my-1.5 flex flex-wrap gap-1.5">
	<Btn id="xsvg" onclick={() => editor.exportSVG()}>Save SVG</Btn>
	<Btn id="xsvelte" onclick={() => editor.exportSvelte()}>Save Svelte</Btn>
	<Btn id="xtsx" onclick={() => editor.exportTSX()}>Save TSX</Btn>
	<Btn id="xpng" onclick={() => editor.exportPNG()}>Save PNG</Btn>
	<Btn id="copy" onclick={() => editor.copySVG()}>Copy SVG</Btn>
	<Btn id="copysvelte" onclick={() => editor.copySvelte()}>Copy Svelte</Btn>
	<Btn id="copytsx" onclick={() => editor.copyTSX()}>Copy TSX</Btn>
</div>
<div class="my-1.5 flex flex-wrap gap-1.5">
	<Btn id="xs1" onclick={() => editor.exportSprite(false)}>Sprite: this icon</Btn>
	<Btn id="xs2" onclick={() => editor.exportSprite(true)}>Sprite: all icons</Btn>
</div>
<textarea
	id="code"
	readonly
	aria-label="SVG code"
	class="h-[110px] w-full resize-y font-mono text-[11px] leading-[1.4]"
	value={editor.code}></textarea>
<div id="msg" role="status" class="min-h-[18px] text-acc">{editor.message}</div>
