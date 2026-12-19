<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types.js';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let name = $state(form?.name ?? data.container.name);
	let sizeG = $state(
		form?.sizeGRaw ?? (data.container.isVariableWeight ? '' : String(data.container.sizeG))
	);
	let isVariableWeight = $state<boolean>(form?.isVariableWeight ?? data.container.isVariableWeight);
	let isSubmitting = $state(false);
</script>

<svelte:head>
	<title>Behältergrösse bearbeiten — beehiveJournal</title>
</svelte:head>

<div class="form-page">
	<div class="form-page__header">
		<a href="/settings/containers" class="back-link">← Behältergrössen</a>
		<h1>Behältergrösse bearbeiten</h1>
	</div>

	<form
		method="POST"
		use:enhance={() => {
			isSubmitting = true;
			return async ({ update }) => {
				await update();
				isSubmitting = false;
			};
		}}
	>
		{#if form?.error}
			<div class="form-error" role="alert">{form.error}</div>
		{/if}

		<div class="field">
			<label class="field-label" for="name">
				Name <span class="required" aria-hidden="true">*</span>
			</label>
			<input
				class="field-input"
				type="text"
				id="name"
				name="name"
				maxlength="60"
				bind:value={name}
				required
				disabled={isSubmitting}
			/>
		</div>

		<div class="field field--checkbox">
			<label class="checkbox-label">
				<input
					type="checkbox"
					name="isVariableWeight"
					bind:checked={isVariableWeight}
					disabled={isSubmitting || data.isReferenced}
				/>
				<span>Variables Gewicht (z.B. Wabenhonig)</span>
			</label>
			{#if data.isReferenced}
				<!-- Disabled checkboxes are not submitted — mirror the value so the server sees it. -->
				{#if isVariableWeight}<input type="hidden" name="isVariableWeight" value="on" />{/if}
				<span class="field-hint">
					Kann nicht geändert werden, da Verkäufe diesen Behälter verwenden.
				</span>
			{:else}
				<span class="field-hint">Das Gewicht wird bei jedem Verkauf in Gramm erfasst.</span>
			{/if}
		</div>

		{#if !isVariableWeight}
			<div class="field">
				<label class="field-label" for="sizeG">
					Grösse (g) <span class="required" aria-hidden="true">*</span>
				</label>
				<input
					class="field-input"
					type="number"
					id="sizeG"
					name="sizeG"
					min="1"
					max="5000"
					step="1"
					bind:value={sizeG}
					required
					disabled={isSubmitting}
				/>
			</div>
		{/if}

		<div class="form-actions">
			<a href="/settings/containers" class="btn btn--ghost">Abbrechen</a>
			<button class="btn btn--primary" type="submit" disabled={isSubmitting}>
				{isSubmitting ? 'Speichern…' : 'Änderungen speichern'}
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

	.field--checkbox {
		margin-bottom: 1.25rem;
	}

	.checkbox-label {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		min-height: 44px;
		font-size: 0.95rem;
		color: var(--color-text, #1a1a1a);
		cursor: pointer;
	}

	.checkbox-label input {
		width: 20px;
		height: 20px;
		accent-color: var(--color-accent, #f59e0b);
	}

	.field-hint {
		display: block;
		font-size: 0.8rem;
		color: var(--color-text-muted, #6b7280);
		margin-top: 0.25rem;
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
