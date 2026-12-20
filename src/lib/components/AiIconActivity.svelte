<script lang="ts">
	import type { ActivityEntry, Icon } from '@/core/types';
	import { svgOf, gridOf } from '@/core/geometry';
	let { activity, icon }: { activity: ActivityEntry; icon: Icon } = $props();
	let phase = $state<'pending' | 'dither' | 'done'>('pending');
	let activityId = $derived(activity.id);
	let finishedAt = $derived(activity.finishedAt);
	$effect(() => {
		const id = activityId,
			finished = finishedAt;
		phase = 'pending';
		if (!finished) return;
		const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const first = setTimeout(
			() => {
				phase = reduced ? 'done' : 'dither';
			},
			reduced ? 0 : 900
		);
		const last = setTimeout(
			() => {
				phase = 'done';
			},
			reduced ? 0 : 1600
		);
		return () => {
			clearTimeout(first);
			clearTimeout(last);
		};
	});
</script>

<span
	class="flex min-w-0 flex-1 items-center gap-2"
	data-ai-phase={phase}
	data-activity-id={activity.id}
	role="status"
	aria-label={phase === 'pending'
		? `AI ${activity.kind === 'create' ? 'creating' : 'updating'} ${icon.name}`
		: phase === 'done'
			? `AI finished ${icon.name}`
			: `Revealing ${icon.name}`}
>
	<span
		class="relative flex size-[22px] shrink-0 items-center justify-center text-mut group-data-[active=true]:fill-acc group-data-[active=true]:text-acc"
	>
		{#if phase === 'pending'}<span class="ai-skeleton ai-skeleton-icon" aria-hidden="true"></span>
		{:else}<span aria-hidden="true" class:dither-reveal={phase === 'dither'}>
				{@html svgOf(icon.variants[0], 22, gridOf(icon))}
			</span>{/if}
	</span>
	<span class="min-w-0 flex-1">
		<span class="block truncate">{icon.name}</span>
		{#if phase === 'pending'}
			<span class="block text-[10px] text-mut">
				AI {activity.kind === 'create' ? 'creating' : 'updating'}…
			</span>
		{:else if phase === 'dither'}
			<span class="block text-[10px] text-mut">Revealing…</span>
		{/if}
	</span>
</span>

<style>
	.dither-reveal {
		display: block;
		mask-size: 4px 4px;
		mask-repeat: repeat;
		animation: dither 700ms steps(1, end) forwards;
	}
	@keyframes dither {
		0% {
			mask-image: url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%224%22%20height%3D%224%22%3E%3Crect%20x%3D%220%22%20y%3D%220%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%222%22%20y%3D%222%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3C%2Fsvg%3E');
		}
		25% {
			mask-image: url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%224%22%20height%3D%224%22%3E%3Crect%20x%3D%220%22%20y%3D%220%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%222%22%20y%3D%220%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%220%22%20y%3D%222%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%222%22%20y%3D%222%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3C%2Fsvg%3E');
		}
		50% {
			mask-image: url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%224%22%20height%3D%224%22%3E%3Crect%20x%3D%220%22%20y%3D%220%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%221%22%20y%3D%220%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%222%22%20y%3D%220%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%223%22%20y%3D%221%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%220%22%20y%3D%222%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%222%22%20y%3D%222%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%221%22%20y%3D%223%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%223%22%20y%3D%223%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3C%2Fsvg%3E');
		}
		75% {
			mask-image: url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%224%22%20height%3D%224%22%3E%3Crect%20x%3D%220%22%20y%3D%220%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%221%22%20y%3D%220%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%222%22%20y%3D%220%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%223%22%20y%3D%220%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%220%22%20y%3D%221%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%223%22%20y%3D%221%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%220%22%20y%3D%222%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%221%22%20y%3D%222%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%222%22%20y%3D%222%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%223%22%20y%3D%222%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%221%22%20y%3D%223%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3Crect%20x%3D%223%22%20y%3D%223%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22white%22%2F%3E%3C%2Fsvg%3E');
		}
		100% {
			mask-image: linear-gradient(white, white);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.dither-reveal {
			animation: none;
			mask-image: none;
		}
	}
</style>
