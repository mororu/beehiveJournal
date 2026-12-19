// src/routes/expenses/new/+page.server.ts

import { fail, redirect } from '@sveltejs/kit';
import {
	getExpenseCategories,
	getExpenseCategoryById,
} from '#lib/server/db/queries/expenseCategories.js';
import { createExpense } from '#lib/server/db/queries/expenses.js';
import { fromDateInput } from '#lib/client/utils/date.js';
import type { Actions, PageServerLoad } from './$types.js';

const MAX_NOTES_LEN = 2000;
const MAX_PRICE_CHF = 1_000_000;
const MIN_SPENT_AT = Math.floor(new Date(2000, 0, 1, 12).getTime() / 1000);

type Raw = { priceChfRaw: string; spentAtRaw: string; categoryIdRaw: string; notes: string };

function failWith(raw: Raw, message: string) {
	return fail(400, { error: message, ...raw });
}

export const load: PageServerLoad = () => {
	return { categories: getExpenseCategories() };
};

export const actions: Actions = {
	default: async ({ request }) => {
		const data = await request.formData();
		const field = (name: string) => ((data.get(name) as string | null) ?? '').trim();
		const raw: Raw = {
			priceChfRaw: field('priceChf'),
			spentAtRaw: field('spentAt'),
			categoryIdRaw: field('categoryId'),
			notes: field('notes'),
		};

		// German-locale decimals — accept a comma. The strict pattern rejects input such
		// as "1'200" that parseFloat would silently truncate to 1.
		if (!/^\d+([.,]\d{1,2})?$/.test(raw.priceChfRaw)) {
			return failWith(raw, 'Ungültiger Preis (z.B. 12.50)');
		}
		const priceChf = Number(raw.priceChfRaw.replace(',', '.'));
		if (priceChf <= 0 || priceChf > MAX_PRICE_CHF) {
			return failWith(raw, `Preis muss grösser als 0 und höchstens ${MAX_PRICE_CHF} CHF sein`);
		}

		const spentAt = fromDateInput(raw.spentAtRaw);
		if (!Number.isFinite(spentAt)) {
			return failWith(raw, 'Ungültiges Datum');
		}
		const maxSpentAt = Math.floor(Date.now() / 1000) + 24 * 3600;
		if (spentAt < MIN_SPENT_AT || spentAt > maxSpentAt) {
			return failWith(raw, 'Datum liegt ausserhalb des zulässigen Bereichs');
		}

		const categoryId = Number(raw.categoryIdRaw);
		if (!Number.isInteger(categoryId) || !getExpenseCategoryById(categoryId)) {
			return failWith(raw, 'Kategorie ist erforderlich');
		}

		if (raw.notes.length > MAX_NOTES_LEN) {
			return failWith(raw, `Bemerkung darf höchstens ${MAX_NOTES_LEN} Zeichen enthalten`);
		}

		createExpense({ spentAt, priceChf, categoryId, notes: raw.notes || null });
		redirect(302, '/expenses');
	},
};
