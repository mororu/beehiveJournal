<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { toDateInput, fromDateInput, formatLot } from '#lib/client/utils/date.js';
	import { addToHarvestsOutbox } from '#lib/client/offline/db.js';
	import { pendingSync } from '#lib/client/stores/pendingSync.js';
	import type { ActionData } from './$types.js';

	let { form }: { form: ActionData } = $props();

	// Stable UUID for this form instance — one UUID whether online or offline
	let clientId = $state(crypto.randomUUID());
	let isSubmitting = $state(false);

	let dateInputValue = $state(toDateInput(Math.floor(Date.now() / 1000)));
	// Fallback to em-dash when the field is empty (browsers allow clearing even `required` inputs)
	// so the read-only Los display never shows "LNaNNaNNaN".
	const losValue = $derived(dateInputValue ? formatLot(fromDateInput(dateInputValue)) : '—');
</script>

<svelte:head>
	<title>Neue Ernte — beehiveJournal</title>
</svelte:head>

<div class="form-page">
	<div class="form-page__header">
		<a href="/harvests" class="back-link">← Ernteverlauf</a>
		<h1>Ernte erfassen</h1>
	</div>

	<form
		method="POST"
		use:enhance={(event) => {
			if (!navigator.onLine) {
				event.cancel();
				isSubmitting = true;

				const formData = new FormData(event.formElement);
				const harvestedAtRaw = (formData.get('harvestedAt') as string | null)?.trim() ?? '';
				let harvestedAt: number;
				if (harvestedAtRaw) {
					harvestedAt = fromDateInput(harvestedAtRaw);
				} else {
					// Fallback = today at local noon (matches fromDateInput's DST-safe anchor)
					const d = new Date();
					d.setHours(12, 0, 0, 0);
					harvestedAt = Math.floor(d.getTime() / 1000);
				}
				const amountKg = parseFloat((formData.get('amountKg') as string | null) ?? '0');
				// Guard against poison-pill outbox entries — the server will reject amountKg <= 0 and
				// the entry would loop forever on retries. Fail fast client-side instead.
				if (!Number.isFinite(amountKg) || amountKg <= 0 || amountKg > 9999) {
					isSubmitting = false;
					return () => {};
				}
				const notes = (formData.get('notes') as string | null)?.trim() || null;

				addToHarvestsOutbox({
					clientId,
					harvestedAt,
					amountKg,
					notes,
					syncStatus: 'pending',
					createdAt: Math.floor(Date.now() / 1000),
				})
					.then(async () => {
						await pendingSync.refresh();
						isSubmitting = false;
						goto('/harvests');
					})
					.catch(() => {
						isSubmitting = false;
					});

				return () => {};
			}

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

		<!-- Harvest date -->
		<div class="field">
			<label class="field-label" for="harvestedAt">
				Erntedatum <span class="required" aria-hidden="true">*</span>
			</label>
			<input
				class="field-input"
				type="date"
				id="harvestedAt"
				name="harvestedAt"
				bind:value={dateInputValue}
				required
				disabled={isSubmitting}
			/>
		</div>

		<!-- Los (read-only, derived from date) -->
		<div class="field">
			<label class="field-label" for="lot">Los</label>
			<input
				class="field-input field-input--readonly"
				type="text"
				id="lot"
				readonly
				value={losValue}
				tabindex="-1"
				aria-readonly="true"
			/>
		</div>

		<!-- Amount kg -->
		<div class="field">
			<label class="field-label" for="amountKg">
				Menge (kg) <span class="required" aria-hidden="true">*</span>
			</label>
			<input
				class="field-input"
				type="number"
				id="amountKg"
				name="amountKg"
				step="0.1"
				min="0.1"
				max="9999"
				value={form?.amountKgRaw ?? ''}
				placeholder="z.B. 11.4"
				required
				disabled={isSubmitting}
			/>
		</div>

		<!-- Notes (optional) -->
		<div class="field">
			<label class="field-label" for="notes">
				Notizen <span class="field-hint">(optional)</span>
			</label>
			<textarea
				class="field-input field-input--textarea"
				id="notes"
				name="notes"
				placeholder="z.B. Frühjahrsschleuderung, gute Qualität..."
				rows="3"
				maxlength="2000"
				disabled={isSubmitting}>{form?.notes ?? ''}</textarea
			>
		</div>

		<input type="hidden" name="clientId" value={clientId} />

		<div class="form-actions">
			<a href="/harvests" class="btn btn--ghost">Abbrechen</a>
			<button class="btn btn--primary" type="submit" disabled={isSubmitting}>
				{isSubmitting ? 'Speichern…' : 'Ernte erfassen'}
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
		transition:
			border-color 0.15s ease,
			box-shadow 0.15s ease;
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

	.field-input--readonly {
		background: var(--color-bg, #f3f4f6);
		color: var(--color-text-muted, #6b7280);
		cursor: default;
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
	}

	.field-input--textarea {
		height: auto;
		padding: 0.75rem 0.875rem;
		resize: vertical;
		field-sizing: content;
		min-height: 80px;
		max-height: 200px;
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
