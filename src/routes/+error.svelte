<script lang="ts">
	import { page } from '$app/state';
	import { isOnline } from '#lib/client/stores/offline.js';

	// Replaces SvelteKit's built-in (English) error page: 404s, server errors, and the
	// rare case where data can't be loaded and a full page load isn't possible.
	// (A failed client-side navigation normally doesn't end here: because the root
	// layout has a server load, SvelteKit falls back to a full page load, which the
	// service worker answers from its page cache when offline.)
	// Also shown when a form submission fails (e.g. offline), so the text covers unsaved
	// changes too. No automatic reload: after a failed form submission that could discard input.

	const notFound = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{notFound ? 'Seite nicht gefunden' : 'Fehler'} — beehiveJournal</title>
</svelte:head>

<main class="error-page">
	{#if notFound}
		<h1>Seite nicht gefunden</h1>
		<p>Diese Seite gibt es nicht (mehr).</p>
	{:else if !$isOnline}
		<h1>Keine Verbindung</h1>
		<p>
			Ohne Verbindung konnte die Seite nicht geladen oder Ihre Änderung nicht gespeichert werden.
			Bitte versuchen Sie es erneut, sobald Sie wieder verbunden sind.
		</p>
		<p>Seiten, die Sie online schon einmal geöffnet haben, lassen sich auch offline öffnen.</p>
	{:else}
		<h1>Etwas ist schiefgelaufen</h1>
		<p>
			Die Seite konnte nicht geladen oder Ihre Änderung nicht gespeichert werden. Bitte prüfen Sie
			Ihre Verbindung und versuchen Sie es erneut.
		</p>
	{/if}

	<div class="actions">
		{#if !notFound}
			<button type="button" class="button button--primary" onclick={() => location.reload()}>
				Neu laden
			</button>
		{/if}
		<a href="/hives" class="button">Zu den Bienenstöcken</a>
	</div>

	{#if !notFound && page.status !== 500}
		<p class="status">Fehlercode {page.status}</p>
	{/if}
</main>

<style>
	.error-page {
		max-width: 600px;
		margin: 0 auto;
		padding: 2rem 1rem;
		color: var(--color-text, #1a1a1a);
	}

	h1 {
		font-size: 1.375rem;
		margin: 0 0 0.75rem;
	}

	p {
		color: var(--color-text-muted, #6b7280);
		line-height: 1.5;
		margin: 0 0 1.5rem;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
	}

	.button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 44px;
		padding: 0 1.25rem;
		border: 1px solid var(--color-border, #e5e7eb);
		border-radius: 8px;
		background-color: var(--color-surface, #ffffff);
		color: var(--color-text, #1a1a1a);
		font: inherit;
		font-weight: 500;
		text-decoration: none;
		cursor: pointer;
	}

	.button--primary {
		border-color: var(--color-accent, #f59e0b);
		background-color: var(--color-accent, #f59e0b);
	}

	.button--primary:hover {
		background-color: var(--color-accent-hover, #d97706);
	}

	.status {
		margin-top: 1.5rem;
		font-size: 0.875rem;
	}
</style>
