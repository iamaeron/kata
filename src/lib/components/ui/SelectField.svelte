<script lang="ts">
	import MenuHighlight from './MenuHighlight.svelte';
	import { Select } from 'base-ui-svelte/select';

	export type SelectOption = { value: string; label: string };

	let {
		id,
		value,
		options,
		onChange,
		ariaLabel,
		class: cls = '',
		title,
		triggerClass = '',
		portalContainer
	}: {
		id?: string;
		value: string;
		options: SelectOption[];
		onChange: (value: string) => void;
		ariaLabel: string;
		class?: string;
		title?: string;
		triggerClass?: string;
		portalContainer?: HTMLElement;
	} = $props();
	const selectedLabel = $derived(options.find((option) => option.value === value)?.label ?? value);
</script>

<Select.Root
	class="min-w-0 {cls}"
	{value}
	modal={false}
	onValueChange={(next) => {
		if (typeof next === 'string') onChange(next);
	}}
>
	<Select.Trigger
		{id}
		aria-label={ariaLabel}
		{title}
		class="inline-flex w-full min-w-0 cursor-pointer items-center justify-between gap-1.5 rounded-md border border-line bg-[#2a2929] px-2 py-1 text-left text-ink [font:inherit] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-acc data-[open]:border-acc {triggerClass}"
		data-ui-trigger
	>
		<Select.Value class="min-w-0 flex-1 truncate">{selectedLabel}</Select.Value>
		<Select.Icon class="shrink-0 opacity-60">
			<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
				<path
					d="m2 3.5 3 3 3-3"
					fill="none"
					stroke="currentColor"
					stroke-width="1.3"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
			</svg>
		</Select.Icon>
	</Select.Trigger>
	<Select.Portal container={portalContainer}>
		<Select.Positioner sideOffset={4} align="start" class="z-50">
			<Select.Popup
				class="menu-surface popup-motion z-60 max-h-60 min-w-[8rem] overflow-auto rounded-md border border-line bg-panel p-1 text-ink shadow-lg outline-none"
			>
				<MenuHighlight />
				<Select.List>
					{#each options as option (option.value)}
						<Select.Item
							value={option.value}
							class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-[13px] outline-none data-[highlighted]:bg-bg data-[selected]:bg-accbg data-[selected]:text-acc"
						>
							<Select.ItemText>{option.label}</Select.ItemText>
							<Select.ItemIndicator class="ml-auto text-xs">✓</Select.ItemIndicator>
						</Select.Item>
					{/each}
				</Select.List>
			</Select.Popup>
		</Select.Positioner>
	</Select.Portal>
</Select.Root>
