// src/routes/expenses/+page.server.ts

import { error, redirect } from '@sveltejs/kit';
import { deleteExpense, getExpenses } from '#lib/server/db/queries/expenses.js';
import type { Actions, PageServerLoad } from './$types.js';

export const load: PageServerLoad = () => {
	return { expenses: getExpenses() };
};

export const actions: Actions = {
	delete: async ({ request }) => {
		const data = await request.formData();
		const id = parseInt((data.get('expenseId') as string | null) ?? '', 10);
		if (isNaN(id)) error(400, 'Ungültige Ausgaben-ID');
		if (!deleteExpense(id)) error(404, 'Ausgabe nicht gefunden');
		redirect(302, '/expenses');
	},
};
