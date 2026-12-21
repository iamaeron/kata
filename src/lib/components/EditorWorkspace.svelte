<script lang="ts">
	import { onMount } from 'svelte';
	import { beforeNavigate, goto } from '$app/navigation';
	import { ProjectWorkspace, type ProjectSnapshot } from '@/core/project-workspace.svelte';
	import ProjectAccessKeys from '@/components/projects/ProjectAccessKeys.svelte';
	let { snapshot, userId }: { snapshot?: ProjectSnapshot; userId?: string } = $props();
	let ready = $state(false);
	let mcpOpen = $state(false);
	let workspace: ProjectWorkspace | undefined;
	let navigating = false;
	beforeNavigate((navigation) => {
		if (!workspace?.dirty || navigating) return;
		if (navigation.willUnload) {
			navigation.cancel();
			return;
		}
		navigation.cancel();
		const target = navigation.to?.url;
		void workspace.flush().then(async (saved) => {
			if (!saved) {
				editor.msg('Your changes are still saved in this browser. Retry saving before leaving.');
				return;
			}
			if (target) {
				navigating = true;
				await goto(target);
			}
		});
	});
	import Header from '@/components/Header.svelte';
	import IconList from '@/components/IconList.svelte';
	import LayerPanel from '@/components/LayerPanel.svelte';
	import MainPanel from '@/components/MainPanel.svelte';
	import RightPanel from '@/components/RightPanel.svelte';
	import VariantTabs from '@/components/VariantTabs.svelte';
	import { editor } from '@/core/editor.svelte.ts';
	import type { Tool } from '@/core/types.ts';

	onMount(() => {
		editor.initSave();
		if (snapshot && userId) workspace = new ProjectWorkspace(editor, snapshot, userId);
		else editor.loadLocalCollection();
		ready = true;
		return () => {
			workspace?.stop();
			editor.stopSync();
		};
	});

	const TOOLS: Record<string, Tool> = {
		v: 'select',
		r: 'rect',
		o: 'ellipse',
		l: 'line',
		p: 'pen'
	};

	function onKeydown(e: KeyboardEvent) {
		if (!editor.icons.length) return;
		const t = e.target as HTMLElement;
		if (
			(e.ctrlKey || e.metaKey) &&
			e.key.toLowerCase() === 'g' &&
			t.closest('.layer-row') &&
			!t.closest('input,textarea,[role=menu],[role=listbox]')
		) {
			e.preventDefault();
			if (e.shiftKey) editor.ungroup();
			else editor.group();
			return;
		}
		if (
			t instanceof Element &&
			(t.matches('input,select,textarea') ||
				t.closest('[data-ui-trigger],[role=menu],[role=listbox]'))
		)
			return;
		const k = e.key.toLowerCase();
		const m = e.metaKey || e.ctrlKey;

		if (m && k === 'z') {
			e.preventDefault();
			if (e.shiftKey) editor.redo();
			else editor.undo();
			return;
		}
		if (m && k === 'g') {
			e.preventDefault();
			if (e.shiftKey) editor.ungroup();
			else editor.group();
			return;
		}

		if (m && k === 'd') {
			e.preventDefault();
			editor.dupShapes();
			return;
		}
		if (m && k === 'c') {
			e.preventDefault();
			editor.copyShapes();
			return;
		}
		if (m && k === 'v') {
			e.preventDefault();
			editor.pasteShapes();
			return;
		}
		if (k === 'enter' && editor.edit) {
			editor.edit = null;
			return;
		}
		if (k === 'enter' && editor.pen) {
			editor.penEnd(false);
			return;
		}
		if (k === 'enter' && editor.sel.size === 1 && editor.tool === 'select') {
			editor.editPts([...editor.sel][0]);
			return;
		}
		if (k === 'escape') {
			if (editor.edit) {
				editor.edit = null;
				return;
			}
			editor.pen = null;
			editor.draft = null;
			editor.sel.clear();
			editor.setTool('select');
			return;
		}
		if (k === 'delete' || k === 'backspace') {
			e.preventDefault();
			if (editor.edit) {
				if (editor.edit.seg != null) editor.delSeg();
				else editor.delPt();
			} else editor.delShapes();
			return;
		}
		if (k.startsWith('arrow') && editor.sel.size) {
			e.preventDefault();
			const d = e.shiftKey ? 1 : 0.5;
			const dx = k === 'arrowleft' ? -d : k === 'arrowright' ? d : 0;
			const dy = k === 'arrowup' ? -d : k === 'arrowdown' ? d : 0;
			editor.nudgeSelection(dx, dy);
			return;
		}
		if ((e.code === 'BracketLeft' || e.code === 'BracketRight') && editor.sel.size) {
			e.preventDefault();
			if (m) editor.order(e.code === 'BracketRight');
			else {
				const d = e.shiftKey ? 90 : 15;
				editor.rotateSelection(e.code === 'BracketRight' ? d : -d);
			}
			return;
		}
		if (e.shiftKey && editor.sel.size && (k === 'h' || k === 'v')) {
			e.preventDefault();
			editor.flip(k === 'h', k === 'v');
			return;
		}
		if (TOOLS[k] && !m) editor.setTool(TOOLS[k]);
	}

	$effect(() => {
		const toast = editor.toolToast;
		const version = editor.toolToastVersion;
		if (!toast) return;
		const timer = setTimeout(() => {
			if (editor.toolToastVersion === version) editor.toolToast = '';
		}, 1600);
		return () => clearTimeout(timer);
	});
</script>

<svelte:head>
	<title>{snapshot ? `${snapshot.project.name} — Kata` : 'Kata'}</title>
	<meta
		name="claude:search"
		content="Kata is a small vector editor for UI icons on 16, 24 or 32 pixel grids. Draw rectangles, ellipses, lines and pen paths, flatten shapes into one path, create variants such as bold, light and filled, and export SVG, PNG or SVG sprites. It feels like a stripped-down Figma for icon sets."
	/>
</svelte:head>

<svelte:window onkeydown={onKeydown} />

{#if ready}
	<div
		id="app"
		class="grid h-full grid-cols-[270px_minmax(0,1fr)_270px] grid-rows-[auto_1fr] max-[900px]:block max-[900px]:h-auto"
	>
		<Header onConnectMcp={() => (mcpOpen = true)} />
		<aside
			id="left"
			class="min-h-0 overflow-hidden border-r border-line bg-panel pl-3 max-[900px]:overflow-visible max-[900px]:border-t max-[900px]:border-r-0"
		>
			<IconList onRetry={() => workspace?.retry()} />
		</aside>
		<div class="relative flex min-h-0 min-w-0 flex-col">
			{#if editor.icons.length}
				<MainPanel class="relative z-0" />
				<div
					class="absolute top-3 right-3 z-40 w-52 max-[900px]:static max-[900px]:mx-3 max-[900px]:mt-3 max-[900px]:w-auto"
				>
					<VariantTabs />
				</div>
				<div
					class="absolute right-3 bottom-3 z-40 w-64 max-[900px]:static max-[900px]:mx-3 max-[900px]:mt-3 max-[900px]:mb-3 max-[900px]:w-auto"
				>
					<LayerPanel />
				</div>
			{:else}
				<div
					class="flex h-full min-h-96 flex-col items-center justify-center gap-4 px-6 text-center"
				>
					<span class="text-xs tracking-widest text-mut uppercase">A fresh canvas</span>
					<h1 class="text-3xl font-medium tracking-tight">Your first icon starts here.</h1>
					<p class="text-sm text-mut">Create an icon or import a JSON file to get started.</p>
					<button
						class="cursor-pointer rounded-lg bg-acc px-5 py-2.5 text-bg"
						onclick={() => editor.newIcon()}
					>
						Create an icon <span aria-hidden="true">＋</span>
					</button>
				</div>
			{/if}
		</div>
		<aside
			id="right"
			class="overflow-auto border-l border-line bg-panel p-3 max-[900px]:border-t max-[900px]:border-l-0"
		>
			<RightPanel />
		</aside>
	</div>
	{#if editor.toolToast}
		<div
			role="status"
			aria-live="polite"
			class="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-line bg-panel px-4 py-2 text-sm text-ink shadow-lg"
		>
			{editor.toolToast}
		</div>
	{/if}

	{#if editor.message && !editor.icons.length}<div
			role="status"
			class="fixed bottom-5 left-1/2 z-60 max-w-lg -translate-x-1/2 rounded-lg border border-line bg-panel px-4 py-3 text-center text-xs text-ink"
		>
			{editor.message}<button
				class="ml-4 cursor-pointer text-mut"
				aria-label="Dismiss message"
				onclick={() => editor.msg('')}
			>
				×
			</button>
		</div>{/if}
{/if}

{#if snapshot}<ProjectAccessKeys project={snapshot.project} bind:open={mcpOpen} />{/if}
