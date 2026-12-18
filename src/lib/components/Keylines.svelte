<script lang="ts">
	let { size = 24 }: { size?: number } = $props();

	// Round every guide onto the icon's integer grid so keylines line up with
	// the canvas grid at 16×16, 24×24 and 32×32.
	const geo = $derived.by(() => {
		const k = size / 24;
		const n = (v: number) => Math.round(v * k);
		const pad = n(2);
		const x3 = n(3);
		const x4 = n(4);
		const x20 = n(20);
		return {
			side: size,
			pad,
			x3,
			x4,
			x20,
			inner: size - 2 * x3,
			safe: size - 2 * pad,
			cx: size / 2,
			r: n(10),
			portraitW: x20 - x4,
			landscapeH: x20 - x4,
			stroke: 0.07 * k
		};
	});
</script>

<g fill="none" stroke="var(--key)" stroke-width={geo.stroke} pointer-events="none">
	<path
		d={`M0 0H${geo.side}V${geo.side}H0Z M${geo.pad} ${geo.pad}V${geo.side - geo.pad}H${geo.side - geo.pad}V${geo.pad}Z`}
		fill="var(--key)"
		fill-opacity=".14"
		fill-rule="evenodd"
		stroke="none"
	/>
	<circle cx={geo.cx} cy={geo.cx} r={geo.r} />
	<rect x={geo.x3} y={geo.x3} width={geo.inner} height={geo.inner} />
	<rect x={geo.x4} y={geo.pad} width={geo.portraitW} height={geo.safe} />
	<rect x={geo.pad} y={geo.x4} width={geo.safe} height={geo.landscapeH} />
	<path
		d={`M${geo.pad} ${geo.pad}L${geo.side - geo.pad} ${geo.side - geo.pad}M${geo.side - geo.pad} ${geo.pad}L${geo.pad} ${geo.side - geo.pad}`}
	/>
</g>
