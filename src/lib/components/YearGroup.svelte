<script lang="ts">
	import type { Snippet } from 'svelte';

	/** Collapsible section for one year of a list (harvests, sales, stings). */
	let {
		year,
		open = false,
		summary,
		children,
	}: { year: number; open?: boolean; summary: string; children: Snippet } = $props();
</script>

<details class="year-group" {open}>
	<summary class="year-group__summary">
		<span class="year-group__year">{year}</span>
		<span class="year-group__meta">{summary}</span>
	</summary>
	{@render children()}
</details>

<style>
	.year-group {
		margin-bottom: 0.75rem;
	}

	.year-group__summary {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.625rem 0.25rem;
		min-height: 44px;
		cursor: pointer;
		list-style: none;
		user-select: none;
	}

	.year-group__summary::-webkit-details-marker {
		display: none;
	}

	.year-group__summary::before {
		content: '▸';
		font-size: 0.9rem;
		color: var(--color-text-muted, #6b7280);
		transition: transform 0.15s ease;
	}

	.year-group[open] > .year-group__summary::before {
		transform: rotate(90deg);
	}

	.year-group__year {
		font-size: 1.1rem;
		font-weight: 700;
		color: var(--color-text, #1a1a1a);
	}

	.year-group__meta {
		margin-left: auto;
		font-size: 0.825rem;
		color: var(--color-text-muted, #6b7280);
	}

	.year-group[open] > .year-group__summary {
		margin-bottom: 0.25rem;
	}
</style>
