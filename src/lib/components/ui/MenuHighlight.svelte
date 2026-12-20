<script lang="ts">
	import { onMount } from 'svelte';

	let highlight: HTMLSpanElement;
	onMount(() => {
		const popup = highlight.parentElement!;
		let frame = 0;
		let placed = false;
		function update() {
			const item = popup.querySelector<HTMLElement>('[data-highlighted]:not([data-disabled])');
			if (!item) {
				highlight.style.opacity = '0';
				return;
			}
			const box = item.getBoundingClientRect();
			const container = popup.getBoundingClientRect();
			const scaleX = container.width / popup.offsetWidth || 1;
			const scaleY = container.height / popup.offsetHeight || 1;
			highlight.style.transitionDuration = placed ? '' : '0ms';
			highlight.style.transform = `translate(${(box.left - container.left) / scaleX + popup.scrollLeft - popup.clientLeft}px, ${(box.top - container.top) / scaleY + popup.scrollTop - popup.clientTop}px)`;
			highlight.style.width = `${box.width / scaleX}px`;
			highlight.style.height = `${box.height / scaleY}px`;
			highlight.style.borderRadius = getComputedStyle(item).borderRadius;
			highlight.style.opacity = '1';
			placed = true;
		}
		function schedule() {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(update);
		}
		const mutations = new MutationObserver(schedule);
		mutations.observe(popup, {
			subtree: true,
			childList: true,
			attributes: true,
			attributeFilter: ['data-highlighted', 'data-disabled']
		});
		const resize = new ResizeObserver(schedule);
		resize.observe(popup);
		popup.addEventListener('scroll', schedule, true);
		schedule();
		return () => {
			cancelAnimationFrame(frame);
			mutations.disconnect();
			resize.disconnect();
			popup.removeEventListener('scroll', schedule, true);
		};
	});
</script>

<span
	bind:this={highlight}
	aria-hidden="true"
	data-menu-highlight
	class="pointer-events-none absolute top-0 left-0 -z-1 bg-[#3d3d3d] opacity-0 transition-[transform,width,height,opacity] duration-150 ease-out motion-reduce:transition-none"
></span>
