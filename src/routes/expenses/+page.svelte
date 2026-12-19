<script lang="ts">
	import { enhance } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import { defaultOpenYear, formatDate, groupByYear } from '#lib/client/utils/date.js';
	import { formatChf } from '#lib/client/utils/number.js';
	import YearGroup from '#lib/components/YearGroup.svelte';
	import type { PageData } from './$types.js';

	let { data }: { data: PageData } = $props();

	const sumChf = (items: PageData['expenses']) => items.reduce((sum, e) => sum + e.priceChf, 0);

	const totalChf = $derived(sumChf(data.expenses));
	const expensesByYear = $derived(
		groupByYear(data.expenses, (e) => e.spentAt).map((group) => {
			const count = group.items.length;
			const label = count === 1 ? 'Ausgabe' : 'Ausgaben';
			return { ...group, summary: `${count} ${label} · ${formatChf(sumChf(group.items))} CHF` };
		})
	);
	const openYear = $derived(defaultOpenYear(expensesByYear.map((g) => g.year)));

	let deleteDialogOpen = $state(false);
	let expenseToDelete = $state<number | null>(null);
	let isDeleting = $state(false);

	function requestDelete(id: number) {
		expenseToDelete = id;
		deleteDialogOpen = true;
	}

	function cancelDelete() {
		expenseToDelete = null;
		deleteDialogOpen = false;
	}
</script>

<svelte:head>
	<title>Ausgaben — beehiveJournal</title>
</svelte:head>

<dialog open={deleteDialogOpen || undefined} class="dialog" aria-labelledby="delete-expense-title">
	<h2 id="delete-expense-title" class="dialog__title">Ausgabe löschen?</h2>
	<p class="dialog__body">Dies kann nicht rückgängig gemacht werden.</p>
	<div class="dialog__actions">
		<button class="btn btn--ghost" type="button" onclick={cancelDelete}>Abbrechen</button>
		{#if expenseToDelete !== null}
			<form
				method="POST"
				action="?/delete"
				use:enhance={() => {
					isDeleting = true;
					return async ({ update }) => {
						await update();
						await refreshAll();
						isDeleting = false;
						deleteDialogOpen = false;
					};
				}}
			>
				<input type="hidden" name="expenseId" value={expenseToDelete} />
				<button class="btn btn--danger" type="submit" disabled={isDeleting}>
					{isDeleting ? 'Löschen…' : 'Löschen'}
				</button>
			</form>
		{/if}
	</div>
</dialog>

<div class="page">
	<div class="page-header">
		<h1>Ausgaben</h1>
		<a href="/expenses/new" class="btn btn--primary">+ Neue Ausgabe</a>
	</div>

	{#if data.expenses.length === 0}
		<div class="empty-state">
			<p>Noch keine Ausgaben erfasst.</p>
		</div>
	{:else}
		<p class="total">
			<span>Total aller Jahre</span>
			<strong>{formatChf(totalChf)} CHF</strong>
		</p>
		{#each expensesByYear as group (group.year)}
			<YearGroup year={group.year} open={group.year === openYear} summary={group.summary}>
				<ul class="expense-list">
					{#each group.items as expense (expense.id)}
						<li class="expense-card">
							<div class="expense-card__header">
								<span class="expense-card__date">{formatDate(expense.spentAt)}</span>
							</div>
							<div class="expense-card__main">
								<div class="expense-card__info">
									<span class="expense-card__category">
										{expense.categoryName}
									</span>
									<span class="expense-card__price">{formatChf(expense.priceChf)} CHF</span>
								</div>
								<button
									class="btn btn--ghost btn--sm btn--delete-trigger"
									type="button"
									onclick={() => requestDelete(expense.id)}
									aria-label="Ausgabe vom {formatDate(expense.spentAt)} löschen"
								>
									Löschen
								</button>
							</div>
							{#if expense.notes}
								<p class="expense-card__notes">{expense.notes}</p>
							{/if}
						</li>
					{/each}
				</ul>
			</YearGroup>
		{/each}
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

	.page-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 1.25rem;
		gap: 0.75rem;
	}

	@media (max-width: 640px) {
		.page-header {
			flex-direction: column;
			align-items: flex-start;
		}
	}

	h1 {
		font-size: 1.5rem;
		font-weight: 700;
		color: var(--color-text, #1a1a1a);
		margin: 0;
	}

	.empty-state {
		padding: 2rem 1rem;
		text-align: center;
		border: 1.5px dashed var(--color-border, #e5e7eb);
		border-radius: 10px;
		color: var(--color-text-muted, #6b7280);
		font-size: 0.9rem;
	}

	.empty-state p {
		margin: 0;
	}

	.total {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.875rem 1rem;
		margin: 0 0 1rem;
		background: var(--color-surface-alt);
		border: 1.5px solid var(--color-border);
		border-radius: 10px;
		font-size: 0.9rem;
		color: var(--color-text-muted);
	}

	.total strong {
		font-size: 1.15rem;
		color: var(--color-text);
	}

	.expense-list {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.625rem;
	}

	.expense-card {
		padding: 0.875rem 1rem;
		background: var(--color-surface, #ffffff);
		border: 1.5px solid var(--color-border, #e5e7eb);
		border-radius: 10px;
	}

	.expense-card__header {
		display: flex;
		gap: 0.75rem;
		align-items: baseline;
		margin-bottom: 0.4rem;
	}

	.expense-card__date {
		font-size: 0.825rem;
		font-weight: 600;
		color: var(--color-text, #1a1a1a);
	}

	.expense-card__main {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.expense-card__info {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		min-width: 0;
	}

	.expense-card__category {
		font-size: 0.9rem;
		color: var(--color-text);
	}

	.expense-card__price {
		font-size: 0.95rem;
		font-weight: 600;
		color: var(--color-text, #1a1a1a);
	}

	.expense-card__notes {
		font-size: 0.825rem;
		color: var(--color-text-muted, #6b7280);
		margin: 0.5rem 0 0;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		line-height: 1.5;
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
