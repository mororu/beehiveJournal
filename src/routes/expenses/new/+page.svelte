<script lang="ts">
	import { enhance } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import { toDateInput } from '#lib/client/utils/date.js';
	import type { ActionData, PageData } from './$types.js';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const todayIso = toDateInput(Math.floor(Date.now() / 1000));

	let priceChf = $state<string>(form?.priceChfRaw ?? '');
	let spentAt = $state<string>(form?.spentAtRaw ?? todayIso);
	let categoryId = $state<string>(form?.categoryIdRaw ?? '');
	let notes = $state<string>(form?.notes ?? '');
	let isSubmitting = $state(false);
</script>

<svelte:head>
	<title>Neue Ausgabe — beehiveJournal</title>
</svelte:head>

<div class="form-page">
	<div class="form-page__header">
		<a href="/expenses" class="back-link">← Ausgaben</a>
		<h1>Ausgabe erfassen</h1>
	</div>

	<form
		method="POST"
		use:enhance={() => {
			isSubmitting = true;
			return async ({ result, update }) => {
				if (result.type === 'redirect') {
					await refreshAll();
				}
				// Keep the entered values when the server rejects them
				await update({ reset: false });
				isSubmitting = false;
			};
		}}
	>
		{#if form?.error}
			<div class="form-error" role="alert">{form.error}</div>
		{/if}

		<div class="field">
			<label class="field-label" for="priceChf">
				Preis (CHF) <span class="required" aria-hidden="true">*</span>
			</label>
			<input
				class="field-input"
				type="text"
				id="priceChf"
				name="priceChf"
				inputmode="decimal"
				pattern={'[0-9]+([.,][0-9]{1,2})?'}
				title="Betrag mit höchstens zwei Nachkommastellen, z.B. 12.50"
				placeholder="z.B. 12.50"
				bind:value={priceChf}
				required
				disabled={isSubmitting}
			/>
		</div>

		<div class="field">
			<label class="field-label" for="spentAt">
				Datum <span class="required" aria-hidden="true">*</span>
			</label>
			<input
				class="field-input"
				type="date"
				id="spentAt"
				name="spentAt"
				min="2000-01-01"
				max={todayIso}
				bind:value={spentAt}
				required
				disabled={isSubmitting}
			/>
		</div>

		<div class="field">
			<label class="field-label" for="categoryId">
				Kategorie <span class="required" aria-hidden="true">*</span>
			</label>
			<select
				class="field-input"
				id="categoryId"
				name="categoryId"
				bind:value={categoryId}
				required
				disabled={isSubmitting}
			>
				<option value="" disabled>Kategorie wählen…</option>
				{#each data.categories as c (c.id)}
					<option value={String(c.id)}>{c.name}</option>
				{/each}
			</select>
			<a href="/settings/categories" class="manage-link">Kategorien bearbeiten</a>
		</div>

		<div class="field">
			<label class="field-label" for="notes">
				Bemerkung <span class="field-hint">(optional)</span>
			</label>
			<textarea
				class="field-input field-input--textarea"
				id="notes"
				name="notes"
				rows="3"
				maxlength="2000"
				bind:value={notes}
				disabled={isSubmitting}></textarea>
		</div>

		<div class="form-actions">
			<a href="/expenses" class="btn btn--ghost">Abbrechen</a>
			<button class="btn btn--primary" type="submit" disabled={isSubmitting}>
				{isSubmitting ? 'Speichern…' : 'Ausgabe erfassen'}
			</button>
		</div>
	</form>
</div>

<style>
	.form-page {
		max-width: 480px;
		margin: 0 auto;
	}

	.form-page__header {
		margin-bottom: 1.5rem;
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
		font-size: 1.4rem;
		font-weight: 700;
		color: var(--color-text, #1a1a1a);
		margin: 0;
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

	.field {
		margin-bottom: 1.25rem;
	}

	.field-label {
		display: block;
		font-size: 0.9rem;
		font-weight: 500;
		color: var(--color-text, #1a1a1a);
		margin-bottom: 0.375rem;
	}

	.field-hint {
		font-size: 0.8rem;
		font-weight: 400;
		color: var(--color-text-muted, #6b7280);
	}

	.required {
		color: var(--color-error-text);
	}

	.field-input {
		width: 100%;
		height: 48px;
		padding: 0 0.875rem;
		font-size: 1rem;
		color: var(--color-text, #1a1a1a);
		background: var(--color-surface, #ffffff);
		border: 1.5px solid var(--color-border, #d1d5db);
		border-radius: 8px;
		box-sizing: border-box;
		font-family: inherit;
	}

	.field-input:focus {
		outline: none;
		border-color: var(--color-accent, #f59e0b);
		box-shadow: 0 0 0 3px var(--color-accent-ring);
	}

	.field-input:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.field-input--textarea {
		height: auto;
		padding: 0.75rem 0.875rem;
		resize: vertical;
		field-sizing: content;
		min-height: 80px;
		max-height: 200px;
	}

	.manage-link {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		font-size: 0.85rem;
		color: var(--color-text-muted);
	}

	.form-actions {
		display: flex;
		gap: 0.75rem;
		justify-content: flex-end;
		margin-top: 1.5rem;
		padding-bottom: 2rem;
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
		min-height: 44px;
	}

	.btn--primary {
		background: var(--color-accent, #f59e0b);
		color: var(--color-on-accent);
	}
	.btn--primary:hover:not(:disabled) {
		background: var(--color-accent-hover, #d97706);
	}
	.btn--primary:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.btn--ghost {
		background: transparent;
		color: var(--color-text-muted, #6b7280);
		border: 1px solid var(--color-border, #d1d5db);
	}
	.btn--ghost:hover {
		background: var(--color-hover, #f3f4f6);
	}
</style>
