<script lang="ts">
	let {
		id,
		checked = $bindable(false),
		label,
		disabled = false,
		onCheckedChange
	}: {
		id?: string;
		checked?: boolean;
		label: string;
		disabled?: boolean;
		onCheckedChange?: (checked: boolean) => void;
	} = $props();
</script>

<button
	{id}
	type="button"
	role="switch"
	aria-label={label}
	aria-checked={checked}
	{disabled}
	onclick={() => {
		checked = !checked;
		onCheckedChange?.(checked);
	}}
	class="relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-0 p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc disabled:cursor-default disabled:opacity-40 motion-reduce:transition-none {checked
		? 'bg-acc'
		: 'bg-[#3b3939]'}"
>
	<span
		aria-hidden="true"
		class="size-4 rounded-full bg-ink shadow-sm transition-transform motion-reduce:transition-none {checked
			? 'translate-x-4'
			: 'translate-x-0'}"
	></span>
</button>
