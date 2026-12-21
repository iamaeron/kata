<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Menu } from 'base-ui-svelte/menu';
	import { apiRequest } from '@/api-client';
	import IconFolder from '@/assets/icons/icon-folder.svelte';
	import MenuHighlight from '../ui/MenuHighlight.svelte';

	let {
		currentProjectId,
		currentProjectName
	}: { currentProjectId?: string; currentProjectName: string } = $props();
	let projects = $state<{ id: string; name: string }[]>([]);
	let loading = $state(false);
	let loadError = $state('');
	let request: AbortController | undefined;

	async function loadProjects() {
		request?.abort();
		const controller = new AbortController();
		request = controller;
		loading = true;
		loadError = '';
		try {
			const result = await apiRequest<{ projects: typeof projects }>('/api/projects', {
				signal: controller.signal
			});
			if (!controller.signal.aborted) projects = result.projects;
		} catch {
			if (!controller.signal.aborted) loadError = 'Couldn’t load projects.';
		} finally {
			if (!controller.signal.aborted) loading = false;
		}
	}
	onDestroy(() => request?.abort());
</script>

<Menu.Root
	modal={false}
	onOpenChange={(open) => {
		if (open) void loadProjects();
	}}
>
	<Menu.Trigger
		title={`Switch project: ${currentProjectName}`}
		data-ui-trigger
		class="inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded-md border-0 bg-[#2a2929] px-1.5 py-0.5 text-inherit [font:inherit] hover:bg-[#343333] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc"
	>
		<span class="max-w-36 truncate">{currentProjectName}</span>
		<svg
			width="14"
			height="14"
			viewBox="0 0 24 24"
			fill="none"
			class="shrink-0 text-mut"
			aria-hidden="true"
		>
			<path
				d="M 6 9 L 12 15 L 18 9"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	</Menu.Trigger>
	<Menu.Portal>
		<Menu.Positioner sideOffset={4} align="start" class="z-50">
			<Menu.Popup
				aria-label="Switch project"
				class="menu-surface popup-motion z-50 max-h-[min(24rem,70vh)] w-60 overflow-y-auto rounded-md border border-line bg-panel p-1 text-ink shadow-lg outline-none"
			>
				<MenuHighlight />
				{#if loading}
					<p role="status" class="px-2 py-2 text-xs text-mut">Loading projects…</p>
				{:else if loadError}
					<p role="status" class="px-2 pt-2 pb-1 text-xs text-mut">{loadError}</p>
				{:else}
					{#each projects as project (project.id)}
						<Menu.LinkItem
							href={`/projects/${encodeURIComponent(project.id)}`}
							aria-current={project.id === currentProjectId ? 'page' : undefined}
							class="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-inherit outline-none"
						>
							<IconFolder size={18} class="shrink-0 text-mut" aria-hidden="true" />
							<span class="min-w-0 flex-1 truncate">{project.name}</span>
							{#if project.id === currentProjectId}<svg
									width="14"
									height="14"
									viewBox="0 0 24 24"
									fill="none"
									class="shrink-0 text-mut"
									aria-hidden="true"
								>
									<path
										d="M 5 12 L 10 17 L 19 7"
										stroke="currentColor"
										stroke-width="2"
										stroke-linecap="round"
										stroke-linejoin="round"
									/>
								</svg>{/if}
						</Menu.LinkItem>
					{:else}
						<p class="px-2 py-2 text-xs text-mut">No projects yet.</p>
					{/each}
				{/if}
				<Menu.Separator class="my-1 border-t border-line" />
				<Menu.LinkItem
					href="/dashboard"
					class="flex w-full cursor-pointer items-center rounded-md px-2 py-1.5 text-[13px] text-inherit outline-none"
				>
					All projects
				</Menu.LinkItem>
			</Menu.Popup>
		</Menu.Positioner>
	</Menu.Portal>
</Menu.Root>
