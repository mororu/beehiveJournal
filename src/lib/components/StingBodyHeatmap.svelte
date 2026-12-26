<script lang="ts">
	import {
		BODY_MAP_VIEWBOX,
		BODY_VIEWS,
		BODY_ZONES,
		splitCountsByZone,
	} from '#lib/client/utils/bodyZones.js';
	// import type is mandatory: a value import of #lib/server/* hard-fails on the client
	import type { StingLocationCount } from '#lib/server/db/queries/stings.js';

	interface Props {
		byLocation: StingLocationCount[];
	}

	let { byLocation }: Props = $props();

	const labelById = new Map(BODY_ZONES.map((z) => [z.id, z.label]));

	// perZone is keyed by zone id, so every shape of a zone (front and back) shares its count
	const split = $derived(splitCountsByZone(byLocation));
	const perZone = $derived(split.perZone);
	const unmatched = $derived(split.unmatched);

	// A CSS value (set via style=, not the fill attribute) so it follows the light/dark theme
	const ZERO_FILL = 'var(--color-zone-empty)';
	/** Amber ramp, lightest → darkest. Sliced from the end when fewer steps survive. */
	const RAMP = ['#fef3c7', '#fcd34d', '#f59e0b', '#d97706'];

	const max = $derived(perZone.size === 0 ? 0 : Math.max(...perZone.values()));

	// With a half-season of data max is often 1 or 2, which would collapse a fixed
	// quartile scale into one indistinguishable shade. Upper bounds are therefore
	// derived from the data, deduplicated and kept strictly increasing.
	const steps = $derived.by(() => {
		if (max === 0) return [];
		const bounds = [Math.ceil(max * 0.25), Math.ceil(max * 0.5), Math.ceil(max * 0.75), max].filter(
			(n) => n >= 1
		);
		const upper = [...new Set(bounds)].sort((a, b) => a - b);
		const colors = RAMP.slice(RAMP.length - upper.length);
		return upper.map((bound, i) => ({
			min: i === 0 ? 1 : upper[i - 1] + 1,
			max: bound,
			color: colors[i],
		}));
	});

	// Chips cover matched zones only — unmatched labels are listed under "Sonstige",
	// so including them here would count them twice against the period total.
	const zoneChips = $derived(
		BODY_ZONES.map((z) => ({ label: z.label, count: perZone.get(z.id) ?? 0 }))
			.filter((c) => c.count > 0)
			.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
	);

	function fillFor(count: number): string {
		if (count <= 0) return ZERO_FILL;
		return steps.find((s) => count <= s.max)?.color ?? ZERO_FILL;
	}

	/** "1 Stich" / "n Stiche" — same pluralisation as the chart tooltip. */
	function plural(n: number): string {
		return n === 1 ? '1 Stich' : `${n} Stiche`;
	}

	function rangeLabel(step: { min: number; max: number }): string {
		return step.min === step.max ? String(step.max) : `${step.min}–${step.max}`;
	}
</script>

{#if byLocation.length === 0}
	<div class="chart-placeholder">
		<p>Keine Stiche in diesem Zeitraum.</p>
	</div>
{:else}
	<div class="heatmap">
		<div class="figures">
			{#each BODY_VIEWS as view (view.id)}
				<figure class="figure">
					<svg
						viewBox={BODY_MAP_VIEWBOX}
						class="svg"
						role="img"
						aria-label="Körperkarte ({view.label}) — Stiche nach Körperstelle"
					>
						{#each view.shapes as shape (shape.id)}
							{@const count = perZone.get(shape.id) ?? 0}
							<path d={shape.d} class="zone" style:fill={fillFor(count)}>
								<title>{labelById.get(shape.id)}: {plural(count)}</title>
							</path>
						{/each}
						<g class="details">
							{#each view.details as d (d)}
								<path {d}></path>
							{/each}
						</g>
					</svg>
					<figcaption>{view.label}</figcaption>
				</figure>
			{/each}
		</div>

		{#if steps.length > 0}
			<ul class="legend">
				{#each steps as step (step.max)}
					<li class="legend__item">
						<span class="legend__swatch" style="background: {step.color}"></span>
						<span>{rangeLabel(step)}</span>
					</li>
				{/each}
			</ul>
		{/if}

		<!-- Text equivalent of the colour encoding — colour alone must not carry the data -->
		<ul class="chips">
			{#each zoneChips as chip (chip.label)}
				<li class="chip"><span class="chip__label">{chip.label}</span> {chip.count}</li>
			{/each}
		</ul>

		{#if unmatched.length > 0}
			<p class="other">
				Sonstige: {unmatched.map((u) => `${u.label} ${u.count}`).join(', ')}
			</p>
		{/if}
	</div>
{/if}

<style>
	.heatmap {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
	}

	.figures {
		display: flex;
		justify-content: center;
		gap: 0.5rem;
		width: 100%;
	}

	.figure {
		flex: 1;
		max-width: 200px;
		margin: 0;
		text-align: center;
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.svg {
		display: block;
		width: 100%;
		height: auto;
	}

	.zone {
		stroke: var(--color-border-strong);
		stroke-width: 1;
		stroke-linejoin: round;
		cursor: default;
	}

	.details {
		fill: none;
		stroke: var(--color-text-muted);
		stroke-width: 0.9;
		stroke-linecap: round;
		stroke-linejoin: round;
		opacity: 0.55;
		pointer-events: none;
	}

	.legend {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.75rem;
		font-size: 0.75rem;
		color: var(--color-text-muted, #6b7280);
	}

	.legend__item {
		display: flex;
		align-items: center;
		gap: 0.3rem;
	}

	.legend__swatch {
		width: 14px;
		height: 14px;
		border-radius: 3px;
		border: 1px solid var(--color-border, #d1d5db);
	}

	.chips {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.375rem;
	}

	.chip {
		font-size: 0.75rem;
		color: var(--color-text, #1a1a1a);
		background: var(--color-hover, #f3f4f6);
		border-radius: 999px;
		padding: 0.15rem 0.6rem;
	}

	.chip__label {
		color: var(--color-text-muted, #6b7280);
	}

	.other {
		font-size: 0.75rem;
		color: var(--color-text-muted, #6b7280);
		margin: 0;
		text-align: center;
	}

	.chart-placeholder {
		padding: 2rem 1rem;
		text-align: center;
		border: 1.5px dashed var(--color-border, #e5e7eb);
		border-radius: 10px;
		color: var(--color-text-muted, #6b7280);
		font-size: 0.875rem;
	}

	.chart-placeholder p {
		margin: 0;
	}
</style>
