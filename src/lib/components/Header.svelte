<script lang="ts">
	import { page } from '$app/state';
	let { onRetry, onConnectMcp }: { onRetry?: () => void; onConnectMcp?: () => void } = $props();
	import IconFlatten from '@/assets/icons/icon-flatten.svelte';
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
		{#if editor.projectName}<a
				class="max-w-36 truncate text-xs text-mut"
				href="/dashboard"
				title="Back to your projects"
			>
				{editor.projectName}
			</a>{/if}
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
			<Btn small onclick={onConnectMcp}>Connect MCP</Btn>
			{#if editor.syncStatus === 'error'}
				<Btn small title={editor.syncError} onclick={onRetry}>Save failed · Retry</Btn>
			{:else}
				<span role="status" class="text-xs text-mut">
					{editor.syncStatus === 'connecting' ? 'Saving…' : 'All changes saved'}
				</span>
			{/if}
			<a class="text-xs text-mut hover:text-ink" href="/dashboard">Projects</a>
		{:else if page.data.user}
			<span class="text-xs text-mut">Saved in this browser</span>
			<a class="rounded-md border border-line px-2 py-1 text-xs hover:border-acc" href="/dashboard">
				Your projects
			</a>
		{:else}
			<a class="text-xs text-mut hover:text-ink" href="/login">Log in</a>
			<a class="rounded-md border border-line px-2 py-1 text-xs hover:border-acc" href="/signup">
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
