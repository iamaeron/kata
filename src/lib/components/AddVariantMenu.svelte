<script lang="ts">
	import { editor } from '@/core/editor.svelte.ts';
	import type { VariantKind } from '@/core/types.ts';
	import Btn from './ui/Btn.svelte';

	const presets: { kind: VariantKind; label: string; hint: string }[] = [
		{ kind: 'copy', label: 'Copy', hint: 'Duplicate the current variant' },
		{ kind: 'bold', label: 'Bold', hint: 'Thicker strokes' },
		{ kind: 'light', label: 'Light', hint: 'Thinner strokes' },
		{ kind: 'filled', label: 'Filled', hint: 'Fill closed shapes' },
		{ kind: 'duotone', label: 'Duotone', hint: 'Outline plus a secondary tinted fill' }
	];

	let open = $state(false);
	let wrap = $state<HTMLDivElement>();
	let menu = $state<HTMLDivElement>();

	function close(refocus = false) {
		open = false;
		if (refocus) wrap?.querySelector<HTMLButtonElement>('button')?.focus();
	}

	function pick(kind: VariantKind) {
		editor.addVariant(kind);
		close(true);
	}

	function items() {
		return [...(menu?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
	}

	function onMenuKeydown(e: KeyboardEvent) {
		// Keep editor shortcuts (Enter = edit points, arrows = nudge) from firing
		// while a menu item has focus.
		e.stopPropagation();
		if (e.key === 'Escape') {
			e.stopPropagation();
			e.preventDefault();
			close(true);
			return;
		}
		if (e.key === 'Tab') {
			close();
			return;
		}
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			const all = items();
			const i = all.indexOf(document.activeElement as HTMLButtonElement);
			const n = e.key === 'ArrowDown' ? (i + 1) % all.length : (i - 1 + all.length) % all.length;
			all[n]?.focus();
		}
	}

	$effect(() => {
		if (!open) return;
		items()[0]?.focus();
		const onDown = (e: PointerEvent) => {
			if (wrap && !wrap.contains(e.target as Node)) open = false;
		};
		window.addEventListener('pointerdown', onDown, true);
		return () => window.removeEventListener('pointerdown', onDown, true);
	});
</script>

<div bind:this={wrap} class="relative inline-flex">
	<Btn
		id="addv"
		title="Add a new variant based on the current one"
		class="inline-flex items-center gap-1.5"
		aria-haspopup="menu"
		aria-expanded={open ? 'true' : 'false'}
		onclick={() => (open = !open)}
		onkeydown={(e: KeyboardEvent) => {
			// Don't let activating the trigger also run an editor Enter/Space shortcut.
			if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
		}}
	>
		Add variant
		<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" class="opacity-60">
			<path
				d="M2 3.5 5 6.5 8 3.5"
				fill="none"
				stroke="currentColor"
				stroke-width="1.4"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	</Btn>

	{#if open}
		<div
			bind:this={menu}
			role="menu"
			aria-label="Variant type"
			tabindex="-1"
			class="absolute top-full left-0 z-20 mt-1 min-w-[10.5rem] rounded-md border border-line bg-panel p-1 shadow-lg"
			onkeydown={onMenuKeydown}
		>
			{#each presets as p (p.kind)}
				<button
					type="button"
					role="menuitem"
					title={p.hint}
					class="flex w-full cursor-pointer items-center rounded px-2 py-1.5 text-left text-[13px] text-inherit hover:bg-bg focus-visible:bg-bg"
					onclick={() => pick(p.kind)}
				>
					{p.label}
				</button>
			{/each}
		</div>
	{/if}
</div>
