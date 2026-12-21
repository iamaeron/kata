<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { Menu } from 'base-ui-svelte/menu';
	import { goto, invalidateAll } from '$app/navigation';
	import { createQuery, createMutation, useQueryClient } from '@tanstack/svelte-query';
	import { browser } from '$app/env';
	import {
		projectsQuery,
		projectKeys,
		refreshProjects,
		createProjectRequest,
		deleteProjectRequest,
		importProjectRequest,
		type ProjectSummary
	} from '@/queries/projects';
	import { authClient } from '@/auth-client';
	import { ApiError } from '@/api-client';
	import Brand from '@/components/account/Brand.svelte';
	import ProjectAccessKeys from '@/components/projects/ProjectAccessKeys.svelte';
	import IconPlus from '@/assets/icons/icon-plus.svelte';
	import IconSearch from '@/assets/icons/icon-search.svelte';
	import IconThreeDotsHorizontal from '@/assets/icons/icon-three-dots-horizontal.svelte';
	import IconTrash from '@/assets/icons/icon-trash.svelte';
	import { validateIcons } from '@/core/authoring';
	import type { Icon } from '@/core/types';
	import type { PageProps } from './$types';
	import '@/components/account/account.css';
	let { data }: PageProps = $props();
	const queryClient = useQueryClient();
	const projectQuery = createQuery(() => ({
		...projectsQuery(data.user!.id),
		enabled: browser,
		initialData: data.loadError ? undefined : data.projects,
		initialDataUpdatedAt: data.projectsFetchedAt
	}));
	$effect(() => {
		const { user, projects, projectsFetchedAt, loadError } = data;
		if (loadError) return;
		untrack(() => {
			const key = projectKeys.list(user!.id);
			if ((queryClient.getQueryState(key)?.dataUpdatedAt ?? 0) < projectsFetchedAt)
				queryClient.setQueryData(key, projects, { updatedAt: projectsFetchedAt });
		});
	});
	const projects = $derived(projectQuery.data ?? []);
	const loadError = $derived(
		projectQuery.isError ? 'Your projects couldn’t be loaded. Please try again.' : ''
	);
	const createProject = createMutation(() => ({
		mutationFn: createProjectRequest,
		onSuccess: () => refreshProjects(queryClient, data.user!.id)
	}));
	const deleteProject = createMutation(() => ({
		mutationFn: deleteProjectRequest,
		onSuccess: (_result, id) => {
			queryClient.removeQueries({ queryKey: [...projectKeys.all(data.user!.id), id] });
			queryClient.setQueryData<ProjectSummary[]>(projectKeys.list(data.user!.id), (old) =>
				old?.filter((p) => p.id !== id)
			);
			return refreshProjects(queryClient, data.user!.id);
		}
	}));
	const importProject = createMutation(() => ({
		mutationFn: importProjectRequest,
		onSuccess: () => refreshProjects(queryClient, data.user!.id)
	}));
	let query = $state('');
	let order = $state('recent');
	let busy = $state(false);
	let error = $state('');
	let projectName = $state('');
	let localIcons = $state<Icon[]>([]);
	let dismissed = $state(false);
	let importMode = $state('new');
	let destination = $state('');
	let importName = $state('');
	let importOperation = '';
	let newDialog = $state<HTMLDialogElement>();
	let importDialog = $state<HTMLDialogElement>();
	let deleteDialog = $state<HTMLDialogElement>();
	let deleting = $state<{ id: string; name: string } | null>(null);
	let deleteError = $state('');
	let mcpOpen = $state(false);
	let mcpProject = $state<{ id: string; name: string } | null>(null);
	let fileInput: HTMLInputElement;
	let importSource = $state('browser');
	let filtered = $derived(
		projects
			.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
			.toSorted((a, b) =>
				order === 'name'
					? a.name.localeCompare(b.name)
					: new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
			)
	);
	const date = (value: Date | string) =>
		new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
			new Date(value)
		);
	onMount(() => {
		try {
			const raw = localStorage.getItem('glyphbench');
			if (raw) localIcons = validateIcons(JSON.parse(raw));
			dismissed = sessionStorage.getItem(`kata:import-dismissed:${data.user!.id}`) === '1';
		} catch {
			/* Invalid browser data is left untouched; JSON import remains available. */
		}
	});
	function dismissImport() {
		dismissed = true;
		try {
			sessionStorage.setItem(`kata:import-dismissed:${data.user!.id}`, '1');
		} catch {
			/* Optional preference. */
		}
	}
	async function report(e: unknown) {
		if (e instanceof ApiError && e.status === 401) {
			await goto('/login');
			return;
		}
		error = e instanceof Error ? e.message : 'Something went wrong. Please try again.';
	}
	async function signOut() {
		busy = true;
		error = '';
		try {
			const result = await authClient.signOut();
			if (result.error) throw new Error('Could not log out. Please try again.');
			queryClient.clear();
			await invalidateAll();
			await goto('/login');
		} catch (e) {
			await report(e);
		} finally {
			busy = false;
		}
	}
	async function requestDelete(project: { id: string; name: string }) {
		deleting = project;
		deleteError = '';
		await tick();
		deleteDialog?.showModal();
	}
	async function connectMcp(project: { id: string; name: string }) {
		mcpProject = project;
		await tick();
		mcpOpen = true;
	}
	async function removeProject(event: SubmitEvent) {
		event.preventDefault();
		if (!deleting || busy) return;
		busy = true;
		deleteError = '';
		try {
			await deleteProject.mutateAsync(deleting.id);
			try {
				const key = `kata:project:${data.user!.id}:${deleting.id}`;
				localStorage.removeItem(key);
				localStorage.removeItem(`${key}:icons`);
			} catch {
				/* Cloud deletion succeeded even if browser storage is unavailable. */
			}
			deleteDialog?.close();
			deleting = null;
		} catch (e) {
			if (e instanceof ApiError && e.status === 401) {
				deleteDialog?.close();
				await goto('/login');
			} else
				deleteError =
					e instanceof Error ? e.message : 'Could not delete this project. Please retry.';
		} finally {
			busy = false;
		}
	}
	function openNew() {
		error = '';
		projectName = '';
		newDialog?.showModal();
	}
	async function create(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		busy = true;
		error = '';
		try {
			const result = await createProject.mutateAsync(projectName.trim());
			newDialog?.close();
			await goto(`/projects/${result.project.id}`);
		} catch (e) {
			await report(e);
		} finally {
			busy = false;
		}
	}
	function openImport(source = 'browser') {
		error = '';
		importSource = source;
		importName = '';
		importMode = projects.length ? 'existing' : 'new';
		destination = projects[0]?.id || '';
		importOperation = crypto.randomUUID();
		importDialog?.showModal();
	}
	async function readFile(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		try {
			if (file.size > 2_000_000) throw new Error('Choose a JSON file smaller than 2 MB.');
			const parsed = JSON.parse(await file.text());
			const icons = validateIcons(Array.isArray(parsed) ? parsed : parsed.icons);
			if (!icons.length) throw new Error('This file has no icons to import.');
			fileIcons = icons;
			openImport('file');
		} catch (e) {
			await report(e);
		}
	}
	let fileIcons = $state<Icon[]>([]);
	async function importIcons(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		busy = true;
		error = '';
		try {
			const body = {
				operationId: importOperation,
				icons: importSource === 'browser' ? localIcons : fileIcons,
				...(importMode === 'existing' ? { projectId: destination } : { name: importName.trim() })
			};
			const result = await importProject.mutateAsync(body);
			if (importSource === 'browser') dismissImport();
			importDialog?.close();
			await goto(`/projects/${result.projectId}`);
		} catch (e) {
			await report(e);
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>Your projects — Kata</title><meta name="robots" content="noindex" />
</svelte:head>
<div class="account-screen dashboard-screen">
	<header class="account-header dashboard-header">
		<div class="dashboard-brand">
			<Brand href="/dashboard" /><span class="header-divider"></span><span class="workspace-label">
				Personal workspace
			</span>
		</div>
		<div class="account-actions">
			<a class="quiet-link" href="/">Local editor <span aria-hidden="true">↗</span></a><span
				class="avatar"
				aria-hidden="true"
			>
				{data.user?.name.slice(0, 1).toUpperCase()}
			</span><button class="quiet-button" onclick={signOut} disabled={busy}>Log out</button>
		</div>
	</header>
	<main class="dashboard-main">
		<div class="dashboard-title">
			<div>
				<p class="eyebrow">A space for your next idea</p>
				<h1>Your projects<span>.</span></h1>
				<p>Good things start with a blank canvas.</p>
			</div>
			<button class="account-primary new-project-button" onclick={openNew} disabled={busy}>
				<IconPlus size={17} />New project
			</button>
		</div>
		{#if localIcons.length && !dismissed}<section
				class="local-import-banner"
				aria-label="Import local icons"
			>
				<div class="import-symbol" aria-hidden="true">↗</div>
				<div>
					<h2>Your local icons can come too.</h2>
					<p>
						Copy your {localIcons.length} browser {localIcons.length === 1 ? 'icon' : 'icons'} into a
						private project. Your local collection stays here.
					</p>
				</div>
				<button class="account-secondary" onclick={() => openImport()}>Import icons</button><button
					class="quiet-button"
					onclick={dismissImport}
				>
					Not now
				</button>
			</section>{/if}
		<div class="project-toolbar">
			<div class="project-tabs">
				<span>All projects</span><span class="project-count">{projects.length}</span>
			</div>
			<div class="project-tools">
				<label class="project-search">
					<IconSearch size={16} /><input
						aria-label="Search projects"
						placeholder="Search projects…"
						bind:value={query}
					/>
				</label><select aria-label="Sort projects" bind:value={order}>
					<option value="recent">Recent first</option><option value="name">Name A–Z</option>
				</select><button class="quiet-button" onclick={() => fileInput.click()}>
					Import JSON
				</button><input
					bind:this={fileInput}
					type="file"
					accept="application/json,.json"
					hidden
					onchange={readFile}
				/>
			</div>
		</div>
		{#if loadError}<div class="feedback error" role="alert">
				{loadError}<button class="quiet-button" onclick={() => projectQuery.refetch()}>
					Retry
				</button>
			</div>{/if}
		{#if error && !newDialog?.open && !importDialog?.open}<p class="feedback error" role="alert">
				{error}
			</p>{/if}
		{#if filtered.length}
			<div class="project-grid">
				{#each filtered as project (project.id)}<article class="group relative min-w-0">
						<a class="project-card" href={`/projects/${project.id}`}>
							<div class="project-cover">
								<div class="cover-grid"></div>
								<svg width="66" height="66" viewBox="0 0 64 64" fill="none" aria-hidden="true">
									<path
										d="M11 19a5 5 0 0 1 5-5h12l6 7h14a5 5 0 0 1 5 5v19a5 5 0 0 1-5 5H16a5 5 0 0 1-5-5V19Z"
										stroke="currentColor"
										stroke-width="2"
										stroke-linejoin="round"
									/><path
										d="M25 35h14m-7-7v14"
										stroke="currentColor"
										stroke-width="2"
										stroke-linecap="round"
									/>
								</svg><span class="private-badge">Private</span>
							</div>
							<div class="project-info">
								<div>
									<h2>{project.name}</h2>
									<p>
										{project.isDefault ? 'Default project' : 'Icon project'}<span>
											·
										</span>{project.revision === 0
											? 'Ready for your first icon'
											: `Updated ${date(project.updatedAt)}`}
									</p>
								</div>
								<span class="open-arrow" aria-hidden="true">↗</span>
							</div>
						</a>
						<Menu.Root modal={false}>
							<Menu.Trigger
								aria-label={`Actions for ${project.name}`}
								disabled={busy}
								class="absolute top-3 right-3 inline-flex size-8 cursor-pointer items-center justify-center rounded-md border border-[#3a352e] bg-[#211e19] text-[#b3a697] shadow-sm transition-opacity hover:bg-[#353029] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc disabled:opacity-40 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100 [@media(hover:none)]:opacity-100"
							>
								<IconThreeDotsHorizontal size={18} />
							</Menu.Trigger>
							<Menu.Portal>
								<Menu.Positioner sideOffset={6} align="end" class="z-50">
									<Menu.Popup
										aria-label={`Project actions for ${project.name}`}
										class="menu-surface popup-motion min-w-40 p-1 text-ink outline-none"
									>
										<Menu.Item
											onClick={() => connectMcp(project)}
											class="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-xs text-ink outline-none"
										>
											<IconPlus size={17} />Connect MCP
										</Menu.Item>
										<Menu.Item
											onClick={() => requestDelete(project)}
											class="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-xs text-[#f0aaa3] outline-none"
										>
											<IconTrash size={17} />Delete project
										</Menu.Item>
									</Menu.Popup>
								</Menu.Positioner>
							</Menu.Portal>
						</Menu.Root>
					</article>{/each}<button class="project-card project-card-new" onclick={openNew}>
					<span class="new-circle"><IconPlus size={22} /></span><span>
						Create a new project
					</span><small>A fresh home for your icons</small>
				</button>
			</div>
		{:else if !loadError && !projectQuery.isPending}<div class="dashboard-empty">
				<IconSearch size={30} />
				<h2>{query ? 'No projects found.' : 'Your next idea belongs here.'}</h2>
				<p>
					{query ? 'Try a different project name.' : 'Create your first project to get started.'}
				</p>
				{#if !query}<button class="account-primary" onclick={openNew}>Create project</button>{/if}
			</div>{/if}
		<div class="dashboard-bottom">
			<span><span class="status-dot"></span>Private by default. Yours to create.</span><span>
				{data.user?.email}
			</span>
		</div>
	</main>
</div>

{#if mcpProject}<ProjectAccessKeys project={mcpProject} bind:open={mcpOpen} />{/if}

<dialog
	bind:this={deleteDialog}
	aria-labelledby="delete-project-heading"
	aria-describedby="delete-project-description"
	oncancel={(event) => {
		if (busy) event.preventDefault();
	}}
	class="modal-surface m-auto w-[420px] max-w-[calc(100vw-32px)] p-7 text-ink backdrop:bg-black/65 backdrop:backdrop-blur-sm"
>
	<form onsubmit={removeProject}>
		<h2 id="delete-project-heading" class="mb-3 text-2xl font-medium tracking-tight">
			Delete project?
		</h2>
		<p id="delete-project-description" class="mb-6 text-sm leading-relaxed text-[#99948e]">
			Delete <strong class="font-medium break-words text-ink">{deleting?.name}</strong> and all its icons
			and access keys? This can’t be undone.
		</p>
		{#if deleteError}<p
				role="alert"
				class="mb-5 rounded-lg border border-[#573030] bg-[#281919] px-3 py-2 text-xs leading-relaxed text-[#f0b5af]"
			>
				{deleteError}
			</p>{/if}
		<div class="flex justify-end gap-3">
			<button
				type="button"
				disabled={busy}
				onclick={() => deleteDialog?.close()}
				class="cursor-pointer rounded-lg border border-[#363636] bg-[#222] px-4 py-2.5 text-xs hover:bg-[#2b2b2b] disabled:opacity-50"
			>
				Cancel
			</button>
			<button
				type="submit"
				disabled={busy}
				class="cursor-pointer rounded-lg border border-[#bd5148] bg-[#b3443c] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#c34d44] disabled:cursor-wait disabled:opacity-50"
			>
				{busy ? 'Deleting…' : 'Delete project'}
			</button>
		</div>
	</form>
</dialog>

<dialog
	bind:this={newDialog}
	class="account-dialog modal-surface"
	aria-labelledby="new-project-heading"
	oncancel={(e) => {
		if (busy) e.preventDefault();
	}}
>
	<form onsubmit={create}>
		<p class="eyebrow">A fresh canvas</p>
		<h2 id="new-project-heading">New project</h2>
		<p>Give your next set of icons a home.</p>
		<label class="account-field">
			Project name<input
				name="projectName"
				required
				maxlength="100"
				placeholder="e.g. Everyday essentials"
				bind:value={projectName}
				disabled={busy}
			/>
		</label>{#if error}<p class="feedback error" role="alert">{error}</p>{/if}
		<div class="dialog-actions">
			<button
				class="account-secondary"
				type="button"
				onclick={() => newDialog?.close()}
				disabled={busy}
			>
				Cancel
			</button><button class="account-primary" type="submit" disabled={busy}>
				{busy ? 'Creating…' : 'Create project'}<span aria-hidden="true">→</span>
			</button>
		</div>
	</form>
</dialog>
<dialog
	bind:this={importDialog}
	class="account-dialog modal-surface"
	aria-labelledby="import-heading"
	oncancel={(e) => {
		if (busy) e.preventDefault();
	}}
>
	<form onsubmit={importIcons}>
		<p class="eyebrow">Bring your ideas along</p>
		<h2 id="import-heading">Import your icons</h2>
		<p>
			{importSource === 'browser' ? localIcons.length : fileIcons.length} icons will be copied with new
			IDs. Existing icons are preserved.
		</p>
		<fieldset
			class="import-options"
			disabled={busy}
			onchange={() => (importOperation = crypto.randomUUID())}
		>
			<legend class="sr-only">Import destination</legend>{#if projects.length}<label>
					<input type="radio" bind:group={importMode} value="existing" /> Add to an existing project
				</label>{/if}<label>
				<input type="radio" bind:group={importMode} value="new" /> Save as a separate project
			</label>
		</fieldset>
		{#if importMode === 'existing'}<label class="account-field">
				Project<select
					bind:value={destination}
					disabled={busy}
					onchange={() => (importOperation = crypto.randomUUID())}
				>
					{#each projects as p}<option value={p.id}>{p.name}</option>{/each}
				</select>
			</label>{:else}<label class="account-field">
				Project name<input
					required
					maxlength="100"
					placeholder="Name your icon set"
					bind:value={importName}
					oninput={() => (importOperation = crypto.randomUUID())}
					disabled={busy}
				/>
			</label>{/if}{#if error}<p class="feedback error" role="alert">{error}</p>{/if}
		<div class="dialog-actions">
			<button
				class="account-secondary"
				type="button"
				onclick={() => importDialog?.close()}
				disabled={busy}
			>
				Cancel
			</button><button class="account-primary" type="submit" disabled={busy}>
				{busy ? 'Importing…' : 'Import icons'}<span aria-hidden="true">→</span>
			</button>
		</div>
	</form>
</dialog>
