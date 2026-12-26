<script lang="ts">
	import { untrack } from 'svelte';
	import { BODY_MAP_VIEWBOX, BODY_VIEWS, BODY_ZONES } from '#lib/client/utils/bodyZones.js';

	let { value = $bindable('') }: { value: string } = $props();

	const labelById = new Map(BODY_ZONES.map((z) => [z.id, z.label]));

	// Start on the view that shows a preselected zone (form re-rendered after an error)
	let viewId = $state(
		untrack(
			() => BODY_VIEWS.find((v) => v.shapes.some((s) => labelById.get(s.id) === value))?.id
		) ?? 'front'
	);
	const view = $derived(BODY_VIEWS.find((v) => v.id === viewId) ?? BODY_VIEWS[0]);

	const shapes = $derived(view.shapes.map((s) => ({ ...s, label: labelById.get(s.id) ?? s.id })));

	function select(label: string) {
		value = value === label ? '' : label;
	}

	function onKeydown(e: KeyboardEvent, label: string) {
		if (e.key !== 'Enter' && e.key !== ' ') return;
		e.preventDefault(); // Space would scroll the page
		select(label);
	}
</script>

<div class="body-map">
	<p class="hint">Tippen Sie auf die gestochene Körperstelle</p>

	<div class="views" role="group" aria-label="Ansicht">
		{#each BODY_VIEWS as v (v.id)}
			<button
				type="button"
				class="view-btn"
				class:view-btn--active={v.id === viewId}
				aria-pressed={v.id === viewId}
				onclick={() => (viewId = v.id)}
			>
				{v.label}
			</button>
		{/each}
	</div>

	<svg
		viewBox={BODY_MAP_VIEWBOX}
		class="svg"
		role="group"
		aria-label="Körperkarte ({view.label}) — Körperstelle wählen"
	>
		<!-- Invisible, wider tap areas below the figure: a near miss still hits narrow zones.
		     Keyboard and screen reader users get the real zones below. -->
		<g aria-hidden="true">
			{#each shapes as shape (shape.id)}
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
				<path d={shape.d} class="hit" onclick={() => select(shape.label)}></path>
			{/each}
		</g>

		{#each shapes as shape (shape.id)}
			{@const selected = value === shape.label}
			<path
				d={shape.d}
				class="zone"
				class:zone--selected={selected}
				role="button"
				tabindex="0"
				aria-label={shape.label}
				aria-pressed={selected}
				onclick={() => select(shape.label)}
				onkeydown={(e) => onKeydown(e, shape.label)}
			>
				<title>{shape.label}</title>
			</path>
		{/each}

		<g class="details" aria-hidden="true">
			{#each view.details as d (d)}
				<path {d}></path>
			{/each}
		</g>

		<g class="side" aria-hidden="true">
			<text x="22" y="100">Links</text>
			<text x="178" y="100">Rechts</text>
		</g>
	</svg>

	<div class="status">
		{#if value}
			<span class="selected-label">📍 <strong>{value}</strong></span>
			<button class="clear-btn" type="button" onclick={() => (value = '')}>Löschen</button>
		{:else}
			<span class="placeholder">Kein Bereich ausgewählt</span>
		{/if}
	</div>
</div>

<style>
	.body-map {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
	}

	.hint {
		font-size: 0.8rem;
		color: var(--color-text-muted, #6b7280);
		margin: 0;
		text-align: center;
	}

	.views {
		display: flex;
		width: 100%;
		max-width: 250px;
		border: 1px solid var(--color-border-strong);
		border-radius: 8px;
		overflow: hidden;
	}

	.view-btn {
		flex: 1;
		min-height: 44px;
		border: none;
		background: var(--color-surface);
		color: var(--color-text-muted);
		font: inherit;
		font-size: 0.875rem;
		cursor: pointer;
	}

	.view-btn:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: -4px;
	}

	.view-btn--active {
		background: var(--color-notice-bg);
		color: var(--color-notice-fg);
		font-weight: 600;
	}

	.svg {
		width: 100%;
		max-width: 250px;
		height: auto;
	}

	.hit {
		fill: none;
		stroke: transparent;
		stroke-width: 14;
		pointer-events: stroke;
		cursor: pointer;
	}

	.zone {
		fill: var(--color-zone-empty);
		stroke: var(--color-border-strong);
		stroke-width: 1;
		stroke-linejoin: round;
		cursor: pointer;
		transition:
			fill 0.12s ease,
			stroke 0.12s ease;
	}

	.zone:hover {
		fill: var(--color-notice-bg);
		stroke: var(--color-accent);
	}

	.zone:focus {
		outline: none;
		stroke: var(--color-accent);
		stroke-width: 2.5;
	}

	.zone--selected {
		fill: var(--color-accent);
		stroke: var(--color-accent-hover);
		stroke-width: 1.25;
	}

	.zone--selected:hover {
		fill: var(--color-accent-hover);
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

	.side {
		font-size: 8px;
		fill: var(--color-text-muted);
		text-anchor: middle;
		pointer-events: none;
		user-select: none;
	}

	.status {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 1.5rem;
	}

	.selected-label {
		font-size: 0.875rem;
		color: var(--color-text, #1a1a1a);
	}

	.placeholder {
		font-size: 0.8rem;
		color: var(--color-text-muted, #6b7280);
		font-style: italic;
	}

	.clear-btn {
		font-size: 0.75rem;
		color: var(--color-text-muted, #6b7280);
		background: none;
		border: 1px solid var(--color-border, #d1d5db);
		border-radius: 4px;
		padding: 0.1rem 0.5rem;
		cursor: pointer;
		font-family: inherit;
	}

	.clear-btn:hover {
		background: var(--color-hover, #f3f4f6);
	}
</style>
