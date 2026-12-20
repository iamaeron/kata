<script lang="ts">
	import { Popover } from 'base-ui-svelte/popover';
	import ColorPicker, { ChromeVariant } from 'svelte-awesome-color-picker';
	let {
		value,
		onChange,
		portalContainer
	}: { value: string; onChange: (color: string) => void; portalContainer?: HTMLElement } = $props();
	let open = $state(false);
</script>

<Popover.Root bind:open>
	<Popover.Trigger
		aria-label="PNG color"
		class="flex h-7 w-full cursor-pointer items-center gap-2 rounded-md bg-[#2a2929] px-2 text-left hover:bg-[#343333]"
	>
		<span
			aria-hidden="true"
			class="relative size-4 shrink-0 overflow-hidden rounded bg-[repeating-conic-gradient(#555_0_25%,#aaa_0_50%)] bg-size-[8px_8px]"
		>
			<span class="absolute inset-0" style:background={value}></span>
		</span>
		<span class="truncate text-xs">{value.toUpperCase()}</span>
	</Popover.Trigger>
	<Popover.Portal container={portalContainer}>
		<Popover.Positioner
			side="left"
			align="start"
			sideOffset={12}
			collisionAvoidance={{ side: 'flip', align: 'shift' }}
			class="z-60"
		>
			<Popover.Popup
				aria-label="PNG color picker"
				class="modal-surface p-2 [--cp-bg-color:#191919] [--cp-border-color:var(--line)] [--cp-input-color:var(--cv)] [--cp-text-color:var(--ink)]"
			>
				<div class="mb-2 flex items-center justify-between px-2">
					<Popover.Title class="font-medium">PNG color</Popover.Title><Popover.Close
						aria-label="Close PNG color picker"
						class="flex size-6 cursor-pointer items-center justify-center rounded text-lg text-mut hover:bg-[#343333] hover:text-ink"
					>
						×
					</Popover.Close>
				</div>
				{#if open}<ColorPicker
						hex={value}
						components={ChromeVariant}
						sliderDirection="horizontal"
						isDialog={false}
						isAlpha
						onInput={({ rgb }) => {
							if (rgb)
								onChange(
									'#' +
										[rgb.r, rgb.g, rgb.b, Math.round(rgb.a * 255)]
											.map((n) => Math.round(n).toString(16).padStart(2, '0'))
											.join('')
								);
						}}
					/>{/if}
			</Popover.Popup>
		</Popover.Positioner>
	</Popover.Portal>
</Popover.Root>
