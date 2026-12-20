<script lang="ts">
	import { page } from '$app/state';
	let { onConnectMcp }: { onConnectMcp?: () => void } = $props();
	import IconFlatten from '@/assets/icons/icon-flatten.svelte';
	import IconFolder from '@/assets/icons/icon-folder.svelte';
	import IconPlug from '@/assets/icons/icon-plug.svelte';
	import IconRedo from '@/assets/icons/icon-redo.svelte';
	import IconUndo from '@/assets/icons/icon-undo.svelte';
	import { editor } from '@/core/editor.svelte.ts';
	import ActionIcon from './ui/ActionIcon.svelte';
	import Btn from './ui/Btn.svelte';

	let importInput: HTMLInputElement;

	async function onImportFile(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		try {
			editor.importJSONText(await file.text());
		} catch (err) {
			editor.msg((err as Error).message);
		}
	}
</script>

<header
	class="z-50 col-span-full grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b border-line bg-panel py-2 pr-3 pl-5 max-[900px]:grid-cols-1 max-[900px]:gap-3 max-[900px]:px-3"
>
	<div class="flex min-w-0 flex-wrap items-center gap-2">
		<a href={editor.projectName ? '/dashboard' : '/'} class="mr-2.5 text-[15px] font-bold">Kata</a>
		{#if editor.projectName}
			<nav aria-label="Project breadcrumb" class="flex min-w-0 items-center gap-2">
				<Btn small class="inline-flex shrink-0 items-center gap-1.5" title="Projects">
					<IconFolder size={22} aria-hidden="true" />
					Projects
					<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
						<path
							d="M 6 9 L 12 15 L 18 9"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
						/>
					</svg>
				</Btn>
				<span class="text-xs text-mut" aria-hidden="true">/</span>
				<span
					class="max-w-36 truncate text-xs text-ink"
					aria-current="page"
					title={editor.projectName}
				>
					{editor.projectName}
				</span>
			</nav>
		{/if}
	</div>
	<div class="flex items-center justify-center gap-2">
		<ActionIcon id="undo" disabled={editor.undoStack.length === 0} onclick={() => editor.undo()}>
			<IconUndo size={22} />
		</ActionIcon>
		<ActionIcon id="redo" disabled={editor.redoStack.length === 0} onclick={() => editor.redo()}>
			<IconRedo size={22} />
		</ActionIcon>
		<div class="h-4 border-r border-line"></div>
		<ActionIcon
			id="flat"
			title="Merge the selected shapes (or all shapes) into one path"
			onclick={() => editor.flatten()}
		>
			<IconFlatten size={22} />
		</ActionIcon>
	</div>
	<div class="flex flex-wrap items-center justify-end gap-2 max-[900px]:justify-start">
		{#if editor.projectName}
			<Btn small class="inline-flex items-center gap-1.5" onclick={onConnectMcp}>
				<IconPlug size={22} aria-hidden="true" />
				Connect MCP
			</Btn>
		{:else if page.data.user}
			<a class="rounded-md bg-[#2a2929] px-2 py-1 text-xs hover:bg-[#343333]" href="/dashboard">
				Your projects
			</a>
		{:else}
			<a class="text-xs text-mut hover:text-ink" href="/login">Log in</a>
			<a class="rounded-md bg-[#2a2929] px-2 py-1 text-xs hover:bg-[#343333]" href="/signup">
				Sign up
			</a>
		{/if}
		<Btn small title="Save all icons as a JSON file" onclick={() => editor.exportJSON()}>
			Export JSON
		</Btn>
		<Btn small title="Load icons from a JSON file" onclick={() => importInput.click()}>
			Import JSON
		</Btn>
		<input
			bind:this={importInput}
			type="file"
			accept="application/json,.json"
			class="hidden"
			onchange={onImportFile}
		/>
	</div>
</header>
