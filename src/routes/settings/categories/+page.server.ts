// src/routes/settings/categories/+page.server.ts

import { error, fail } from '@sveltejs/kit';
import {
	countExpensesForCategory,
	createExpenseCategory,
	deleteExpenseCategory,
	expenseCategoryNameExists,
	getExpenseCategories,
	getExpenseCategoryById,
	renameExpenseCategory,
} from '#lib/server/db/queries/expenseCategories.js';
import type { Actions, PageServerLoad } from './$types.js';

const MAX_NAME_LEN = 60;

export const load: PageServerLoad = () => {
	return { categories: getExpenseCategories() };
};

function readName(data: FormData): string {
	return ((data.get('name') as string | null) ?? '').trim();
}

function requireCategory(data: FormData) {
	const id = Number(data.get('categoryId') || NaN);
	if (!Number.isInteger(id)) error(400, 'Ungültige Kategorie-ID');
	const category = getExpenseCategoryById(id);
	if (!category) error(404, 'Kategorie nicht gefunden');
	return category;
}

/** Returns a German error message, or null if the name can be used. */
function validateName(name: string, exceptId?: number): string | null {
	if (!name) return 'Name ist erforderlich';
	if (name.length > MAX_NAME_LEN) return `Name darf höchstens ${MAX_NAME_LEN} Zeichen enthalten`;
	if (expenseCategoryNameExists(name, exceptId)) return `Kategorie „${name}“ gibt es bereits`;
	return null;
}

export const actions: Actions = {
	create: async ({ request }) => {
		const name = readName(await request.formData());
		const message = validateName(name);
		if (message) return fail(400, { error: message });
		createExpenseCategory(name);
	},

	rename: async ({ request }) => {
		const data = await request.formData();
		const category = requireCategory(data);
		const name = readName(data);
		const message = validateName(name, category.id);
		if (message) return fail(400, { error: message });
		renameExpenseCategory(category.id, name);
	},

	delete: async ({ request }) => {
		const category = requireCategory(await request.formData());
		const used = countExpensesForCategory(category.id);
		if (used > 0) {
			const label = used === 1 ? '1 Ausgabe' : `${used} Ausgaben`;
			return fail(409, {
				error: `„${category.name}“ wird von ${label} verwendet und kann nicht gelöscht werden.`,
			});
		}
		deleteExpenseCategory(category.id);
	},
};
