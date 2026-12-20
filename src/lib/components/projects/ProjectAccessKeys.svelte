<script lang="ts">
	import { onDestroy } from 'svelte';
	import { apiRequest, ApiError } from '@/api-client';
	import { buildMcpConfig, projectMcpUrl, type McpClient } from '@/core/mcp-config';
	import IconCopy from '@/assets/icons/icon-copy.svelte';
	import IconPlus from '@/assets/icons/icon-plus.svelte';
	let {
		open = $bindable(false),
		project
	}: { open?: boolean; project: { id: string; name: string } } = $props();
	type KeyInfo = {
		id: string;
		name: string;
		prefix: string;
		expiresAt: string;
		revokedAt: string | null;
	};
	let dialog = $state<HTMLDialogElement>();
	let keys = $state<KeyInfo[]>([]);
	let loading = $state(false);
	let busy = $state(false);
	let error = $state('');
	let name = $state('AI client');
	let secret = $state('');
	let secretId = $state('');
	let reveal = $state(false);
	let copied = $state('');
	let confirmRevoke = $state<KeyInfo | null>(null);
	let client = $state<McpClient>('opencode-v2');
	let origin = $state('');
	let controller: AbortController | undefined;
	let clipboardTimer: ReturnType<typeof setTimeout> | undefined;
	const inputClass =
		'min-h-10 w-full rounded-lg border border-[#343434] bg-[#111] px-3 py-2 text-sm text-ink outline-offset-2 placeholder:text-[#686868] disabled:opacity-50';
	const buttonClass =
		'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#3a3a3a] bg-[#252525] px-3 py-2 text-xs text-ink hover:bg-[#343434] disabled:cursor-wait disabled:opacity-50';
	const endpoint = (id = project.id) => `/api/projects/${encodeURIComponent(id)}/keys`;
	const expired = (key: KeyInfo) => new Date(key.expiresAt).getTime() <= Date.now();
	const formatDate = (date: string) =>
		new Intl.DateTimeFormat('en', {
			month: 'short',
			day: 'numeric',
			year: 'numeric',
			timeZone: 'UTC'
		}).format(new Date(date));
	const mcpUrl = $derived(projectMcpUrl(origin, project.id));
	const preview = $derived(
		buildMcpConfig({
			client,
			origin,
			projectId: project.id,
			key: reveal && secret ? secret : 'YOUR_PROJECT_ACCESS_KEY'
		})
	);
	$effect(() => {
		const element = dialog;
		const id = project.id;
		if (!element) return;
		if (!open) {
			element.close();
			return;
		}
		origin = window.location.origin;
		error = '';
		secret = '';
		secretId = '';
		reveal = false;
		copied = '';
		confirmRevoke = null;
		keys = [];
		controller = new AbortController();
		const signal = controller.signal;
		element.showModal();
		void load(id, signal);
		return () => controller?.abort();
	});
	onDestroy(() => {
		controller?.abort();
		clearTimeout(clipboardTimer);
	});
	async function load(id: string, signal?: AbortSignal) {
		loading = true;
		try {
			const response = await apiRequest<{ keys: KeyInfo[] }>(endpoint(id), { signal });
			if (!signal?.aborted && open && project.id === id) keys = response.keys;
		} catch (e) {
			if (!signal?.aborted)
				error =
					e instanceof ApiError && e.status === 401
						? 'Sign in again to manage project keys.'
						: 'Could not load access keys. Please retry.';
		} finally {
			if (!signal?.aborted) loading = false;
		}
	}
	function close() {
		if (busy) return;
		open = false;
		secret = '';
		secretId = '';
		reveal = false;
		copied = '';
		confirmRevoke = null;
	}
	async function generate(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		busy = true;
		error = '';
		copied = '';
		const id = project.id;
		try {
			const generated = await apiRequest<{ id: string; secret: string }>(endpoint(id), {
				method: 'POST',
				signal: controller?.signal,
				body: JSON.stringify({ name: name.trim() })
			});
			secret = generated.secret;
			secretId = generated.id;
			reveal = false;
			await load(id, controller?.signal);
		} catch (e) {
			if (!controller?.signal.aborted)
				error = e instanceof Error ? e.message : 'Could not generate a key.';
		} finally {
			busy = false;
		}
	}
	async function revoke() {
		if (!confirmRevoke || busy) return;
		busy = true;
		error = '';
		copied = '';
		const id = project.id;
		try {
			await apiRequest(`${endpoint(id)}/${encodeURIComponent(confirmRevoke.id)}`, {
				method: 'DELETE',
				signal: controller?.signal
			});
			if (secretId === confirmRevoke.id) {
				secret = '';
				secretId = '';
				reveal = false;
			}
			confirmRevoke = null;
			await load(id, controller?.signal);
		} catch (e) {
			if (!controller?.signal.aborted)
				error = e instanceof Error ? e.message : 'Could not revoke this key.';
		} finally {
			busy = false;
		}
	}
	async function copy(value: string, label: string) {
		try {
			await navigator.clipboard.writeText(value);
			copied = label;
			clearTimeout(clipboardTimer);
			clipboardTimer = setTimeout(() => (copied = ''), 2000);
		} catch {
			error = 'Clipboard access is unavailable. Show the key and copy it manually.';
		}
	}
</script>

<dialog
	bind:this={dialog}
	onclose={close}
	oncancel={(event) => {
		if (busy) event.preventDefault();
	}}
	aria-labelledby="mcp-heading"
	class="m-auto max-h-[90dvh] w-[640px] max-w-[calc(100vw-28px)] overflow-auto rounded-xl border border-[#090909] bg-[#191919] p-6 text-ink shadow-[inset_0_0_0_1px_#373737,0_30px_100px_#0008] outline outline-[#393939] backdrop:bg-black/65 backdrop:backdrop-blur-sm sm:p-7"
>
	<div class="mb-6 flex items-start justify-between gap-4">
		<div>
			<h2 id="mcp-heading" class="text-2xl font-medium tracking-tight">Connect MCP</h2>
			<p class="mt-2 text-sm break-words text-mut">{project.name}</p>
		</div>
		<button
			type="button"
			aria-label="Close MCP settings"
			disabled={busy}
			onclick={close}
			class="cursor-pointer rounded-md px-2 py-1 text-lg text-mut hover:bg-[#303030] hover:text-ink disabled:opacity-50"
		>
			×
		</button>
	</div>
	{#if error}<div
			role="alert"
			class="mb-5 flex items-center justify-between gap-3 rounded-lg border border-[#573030] bg-[#281919] px-3 py-2 text-xs leading-relaxed text-[#f0b5af]"
		>
			{error}<button
				class="shrink-0 cursor-pointer underline"
				disabled={busy}
				onclick={() => {
					error = '';
					void load(project.id, controller?.signal);
				}}
			>
				Retry
			</button>
		</div>{/if}
	<div class="mb-6">
		<label class="text-xs text-[#c4c1be]" for="mcp-url">MCP URL</label>
		<div class="mt-2 flex gap-2">
			<input
				id="mcp-url"
				aria-label="MCP URL"
				readonly
				value={mcpUrl}
				class="{inputClass} min-w-0 flex-1 font-mono text-xs"
			/><button type="button" class={buttonClass} onclick={() => copy(mcpUrl, 'URL copied')}>
				<IconCopy size={15} />Copy URL
			</button>
		</div>
		<p class="mt-2 text-xs text-mut">Use your access key as an Authorization Bearer token.</p>
	</div>

	<form onsubmit={generate} class="mb-6 flex flex-wrap items-end gap-3">
		<label class="min-w-0 flex-1 text-xs text-[#c4c1be]">
			Key name<input
				name="keyName"
				class="{inputClass} mt-2"
				bind:value={name}
				required
				maxlength="100"
				disabled={busy}
			/>
		</label><button
			type="submit"
			disabled={busy || loading}
			class="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#ffc6a0] bg-acc px-4 py-2 text-xs font-medium text-[#291b12] hover:bg-[#ffc29a] disabled:cursor-wait disabled:opacity-50"
		>
			<IconPlus size={16} />{busy ? 'Working…' : 'Generate key'}
		</button>
	</form>
	{#if secret}
		<section
			aria-label="New project key"
			class="mb-6 rounded-lg border border-[#493424] bg-[#221b16] p-4"
		>
			<p class="mb-3 text-xs text-[#d4bcaa]">Copy this key now. It won’t be shown again.</p>
			<div class="flex flex-wrap gap-2">
				<input
					aria-label="New project access key"
					class="{inputClass} min-w-0 flex-1 font-mono text-xs"
					type={reveal ? 'text' : 'password'}
					value={secret}
					readonly
					autocomplete="off"
					spellcheck="false"
				/><button
					type="button"
					class={buttonClass}
					aria-label={reveal ? 'Hide access key' : 'Show access key'}
					aria-pressed={reveal}
					onclick={() => (reveal = !reveal)}
				>
					{reveal ? 'Hide' : 'Show'}
				</button><button
					type="button"
					class={buttonClass}
					onclick={() => copy(secret, 'Key copied')}
				>
					<IconCopy size={15} />Copy key
				</button>
			</div>
			<div class="mt-5">
				<label class="text-xs text-[#c4c1be]">
					AI client<select bind:value={client} class="{inputClass} mt-2">
						<option value="opencode-v1">OpenCode v1</option><option value="opencode-v2">
							OpenCode v2
						</option><option value="standard">Cursor / HTTP clients</option><option value="codex">
							Codex
						</option>
					</select>
				</label>
			</div>
			<details class="mt-4">
				<summary class="cursor-pointer text-xs text-[#b9a99c]">View configuration</summary>
				<pre
					class="mt-3 max-h-52 overflow-auto rounded-lg border border-[#38312a] bg-[#12110f] p-3 font-mono text-[11px] leading-relaxed">{preview}</pre>
			</details>
			<button
				type="button"
				class="{buttonClass} mt-4"
				onclick={() =>
					copy(
						buildMcpConfig({ client, origin, projectId: project.id, key: secret }),
						'Config copied'
					)}
			>
				<IconCopy size={15} />Copy config with key
			</button>
			<p class="mt-3 text-xs leading-relaxed text-[#9e8d80]">
				Add this URL and key to your client, or paste the copied config. Keep the key private.
			</p>
		</section>
	{/if}
	{#if copied}<p role="status" class="mb-4 text-xs text-acc">{copied}</p>{/if}
	<div class="mb-3 flex items-center justify-between">
		<h3 class="text-sm font-medium">Project access keys</h3>
		<span class="text-xs text-mut">Expire after 90 days</span>
	</div>
	{#if loading}<p role="status" class="py-5 text-sm text-mut">Loading keys…</p>
	{:else if !keys.length}<p
			class="rounded-lg border border-dashed border-[#343434] px-4 py-5 text-center text-xs text-mut"
		>
			No access keys yet.
		</p>
	{:else}<ul class="divide-y divide-[#2e2e2e] overflow-hidden rounded-lg border border-[#343434]">
			{#each keys as key (key.id)}<li class="flex items-center justify-between gap-3 px-3 py-3">
					<div class="min-w-0">
						<p class="truncate text-xs font-medium">{key.name}</p>
						<p class="mt-1.5 text-[11px] text-mut">
							<span class="font-mono">{key.prefix}…</span><span class="mx-2">·</span>{key.revokedAt
								? 'Revoked'
								: expired(key)
									? 'Expired'
									: `Expires ${formatDate(key.expiresAt)}`}
						</p>
					</div>
					{#if !key.revokedAt && !expired(key)}<button
							type="button"
							aria-label={`Revoke ${key.name}`}
							disabled={busy}
							class="shrink-0 cursor-pointer rounded-md px-2 py-1.5 text-xs text-[#e5a29c] hover:bg-[#392321] disabled:opacity-50"
							onclick={() => (confirmRevoke = key)}
						>
							Revoke
						</button>{/if}
				</li>{/each}
		</ul>{/if}
	{#if confirmRevoke}<div class="mt-4 rounded-lg border border-[#55332d] bg-[#271c19] p-4">
			<p class="text-xs leading-relaxed text-[#d9b3a9]">
				Revoke <strong>{confirmRevoke.name}</strong>? Its MCP connection will lose access.
			</p>
			<div class="mt-3 flex justify-end gap-2">
				<button
					type="button"
					class={buttonClass}
					disabled={busy}
					onclick={() => (confirmRevoke = null)}
				>
					Cancel
				</button><button
					type="button"
					class="cursor-pointer rounded-lg bg-[#b3443c] px-3 py-2 text-xs text-white hover:bg-[#c34d44] disabled:opacity-50"
					disabled={busy}
					onclick={revoke}
				>
					{busy ? 'Revoking…' : 'Revoke key'}
				</button>
			</div>
		</div>{/if}
</dialog>
