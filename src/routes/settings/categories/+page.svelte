<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '$app/forms';
	import type { ActionData, PageData } from './$types.js';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	type Category = PageData['categories'][number];

	let editingId = $state<number | null>(null);
	let toDelete = $state<Category | null>(null);
	let isSubmitting = $state(false);

	/** Runs `onDone` after the action; a rejected name stays in its input. */
	function submit(onDone: (succeeded: boolean) => void): SubmitFunction {
		return () => {
			isSubmitting = true;
			return async ({ result, update }) => {
				const succeeded = result.type === 'success';
				await update({ reset: succeeded });
				isSubmitting = false;
				onDone(succeeded);
			};
		};
	}

	function scrollIntoView(el: HTMLElement) {
		el.scrollIntoView({ block: 'center' });
	}

	function focusAndSelect(input: HTMLInputElement) {
		input.focus();
		input.select();
	}
</script>

<svelte:head>
	<title>Ausgaben-Kategorien — beehiveJournal</title>
</svelte:head>

<dialog
	open={toDelete !== null || undefined}
	class="dialog"
	aria-labelledby="delete-category-title"
>
	<h2 id="delete-category-title" class="dialog__title">Kategorie „{toDelete?.name}“ löschen?</h2>
	<p class="dialog__body">Dies kann nicht rückgängig gemacht werden.</p>
	<div class="dialog__actions">
		<button class="btn btn--ghost" type="button" onclick={() => (toDelete = null)}>
			Abbrechen
		</button>
		<form method="POST" action="?/delete" use:enhance={submit(() => (toDelete = null))}>
			<input type="hidden" name="categoryId" value={toDelete?.id} />
			<button class="btn btn--danger" type="submit" disabled={isSubmitting}>
				{isSubmitting ? 'Löschen…' : 'Löschen'}
			</button>
		</form>
	</div>
</dialog>

<div class="page">
	<a href="/settings" class="back-link">← Einstellungen</a>
	<h1>Ausgaben-Kategorien</h1>

	{#if form?.error}
		<!-- Re-created per response, so every error scrolls into view (the list can be long) -->
		{#key form}
			<div role="alert" class="form-error" {@attach scrollIntoView}>{form.error}</div>
		{/key}
	{/if}

	<form
		class="name-form name-form--new"
		method="POST"
		action="?/create"
		use:enhance={submit(() => {})}
	>
		<input
			class="field-input"
			name="name"
			maxlength="60"
			placeholder="Neue Kategorie"
			aria-label="Name der neuen Kategorie"
			autocomplete="off"
			required
		/>
		<button class="btn btn--primary" type="submit" disabled={isSubmitting}>Hinzufügen</button>
	</form>

	{#if data.categories.length === 0}
		<div class="empty-state">Noch keine Kategorien.</div>
	{:else}
		<ul class="category-list">
			{#each data.categories as category (category.id)}
				<li class="category-card">
					{#if editingId === category.id}
						<form
							class="name-form"
							method="POST"
							action="?/rename"
							use:enhance={submit((succeeded) => {
								if (succeeded) editingId = null;
							})}
						>
							<input type="hidden" name="categoryId" value={category.id} />
							<input
								class="field-input"
								name="name"
								value={category.name}
								maxlength="60"
								aria-label="Neuer Name für {category.name}"
								autocomplete="off"
								required
								{@attach focusAndSelect}
							/>
							<button class="btn btn--ghost" type="button" onclick={() => (editingId = null)}>
								Abbrechen
							</button>
							<button class="btn btn--primary" type="submit" disabled={isSubmitting}>
								Speichern
							</button>
						</form>
					{:else}
						<span class="category-card__name">{category.name}</span>
						<div class="category-card__actions">
							<button
								class="btn btn--ghost btn--sm"
								type="button"
								onclick={() => (editingId = category.id)}
								aria-label="Kategorie {category.name} bearbeiten"
							>
								Bearbeiten
							</button>
							<button
								class="btn btn--ghost btn--sm btn--delete-trigger"
								type="button"
								onclick={() => (toDelete = category)}
								aria-label="Kategorie {category.name} löschen"
							>
								Löschen
							</button>
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.dialog {
		position: fixed;
		inset: 0;
		z-index: 100;
		margin: auto;
		width: calc(100% - 2rem);
		max-width: 380px;
		background: var(--color-surface, #ffffff);
		border: none;
		border-radius: 12px;
		padding: 1.5rem;
		box-shadow: 0 8px 32px rgba(0, 0, 0, 0.18);
	}

	.dialog::backdrop {
		background: var(--color-overlay);
	}

	.dialog__title {
		font-size: 1.05rem;
		font-weight: 700;
		color: var(--color-text, #1a1a1a);
		margin: 0 0 0.5rem;
	}

	.dialog__body {
		font-size: 0.875rem;
		color: var(--color-text-muted, #6b7280);
		margin: 0 0 0.5rem;
	}

	.dialog__actions {
		display: flex;
		gap: 0.75rem;
		justify-content: flex-end;
		margin-top: 1.25rem;
	}

	.page {
		max-width: 600px;
		margin: 0 auto;
	}

	.back-link {
		display: inline-block;
		font-size: 0.85rem;
		color: var(--color-text-muted, #6b7280);
		text-decoration: none;
		margin-bottom: 0.5rem;
	}

	.back-link:hover {
		color: var(--color-text, #1a1a1a);
	}

	h1 {
		font-size: 1.5rem;
		font-weight: 700;
		color: var(--color-text, #1a1a1a);
		margin: 0 0 1.25rem;
	}

	.form-error {
		background: var(--color-error-bg);
		color: var(--color-error-text);
		border: 1px solid var(--color-error-border);
		border-radius: 8px;
		padding: 0.75rem 1rem;
		font-size: 0.9rem;
		margin-bottom: 1.25rem;
	}

	.empty-state {
		padding: 2rem 1rem;
		text-align: center;
		border: 1.5px dashed var(--color-border, #e5e7eb);
		border-radius: 10px;
		color: var(--color-text-muted, #6b7280);
		font-size: 0.9rem;
	}

	.category-list {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.625rem;
	}

	.category-card {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.875rem 1rem;
		background: var(--color-surface, #ffffff);
		border: 1.5px solid var(--color-border, #e5e7eb);
		border-radius: 10px;
	}

	.category-card__name {
		min-width: 0;
		overflow-wrap: anywhere;
		font-size: 0.95rem;
		font-weight: 600;
		color: var(--color-text, #1a1a1a);
	}

	.category-card__actions {
		display: flex;
		gap: 0.5rem;
		flex-shrink: 0;
	}

	.name-form {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		width: 100%;
	}

	.name-form--new {
		margin-bottom: 1.25rem;
	}

	.field-input {
		flex: 1 1 180px;
		min-width: 0;
		height: 48px;
		padding: 0 0.875rem;
		font-size: 1rem;
		font-family: inherit;
		color: var(--color-text);
		background: var(--color-input-bg);
		border: 1.5px solid var(--color-border);
		border-radius: 8px;
		box-sizing: border-box;
	}

	.field-input:focus {
		outline: none;
		border-color: var(--color-accent);
		box-shadow: 0 0 0 3px var(--color-accent-ring);
	}

	.btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		height: 48px;
		padding: 0 1.25rem;
		font-size: 0.95rem;
		font-weight: 600;
		border-radius: 8px;
		text-decoration: none;
		cursor: pointer;
		border: none;
		transition: background-color 0.15s ease;
		font-family: inherit;
		white-space: nowrap;
		min-height: 44px;
	}

	.btn--primary {
		background: var(--color-accent, #f59e0b);
		color: var(--color-on-accent);
	}
	.btn--primary:hover {
		background: var(--color-accent-hover, #d97706);
	}

	.btn--ghost {
		background: transparent;
		color: var(--color-text-muted, #6b7280);
		border: 1px solid var(--color-border, #d1d5db);
	}
	.btn--ghost:hover {
		background: var(--color-hover, #f3f4f6);
	}

	.btn--sm {
		height: 44px;
		font-size: 0.825rem;
		padding: 0 0.75rem;
	}

	.btn--delete-trigger {
		color: var(--color-error-text);
		border-color: var(--color-error-border);
	}
	.btn--delete-trigger:hover {
		background: var(--color-error-bg);
	}

	.btn--danger {
		background: var(--color-danger);
		color: var(--color-on-status);
		border: none;
	}
	.btn--danger:hover:not(:disabled) {
		background: var(--color-danger-hover);
	}
	.btn--danger:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}
</style>
