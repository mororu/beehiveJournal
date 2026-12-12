<script lang="ts">
	/** Health score 1–5 */
	let { score }: { score: number } = $props();

	const colorClass = $derived(
		score <= 2 ? 'badge--red' : score === 3 ? 'badge--amber' : 'badge--green'
	);

	const label = $derived(
		score === 1
			? 'Kritisch'
			: score === 2
				? 'Schlecht'
				: score === 3
					? 'Mittel'
					: score === 4
						? 'Gut'
						: 'Ausgezeichnet'
	);
</script>

<span
	class="health-badge {colorClass}"
	title="Gesundheit: {label}"
	aria-label="Gesundheitsbewertung {score} — {label}"
>
	{score}
</span>

<style>
	.health-badge {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--color-on-status);
		flex-shrink: 0;
	}

	.badge--red {
		background-color: var(--color-danger);
	}

	.badge--amber {
		background-color: var(--color-warn);
	}

	.badge--green {
		background-color: var(--color-good);
	}
</style>
