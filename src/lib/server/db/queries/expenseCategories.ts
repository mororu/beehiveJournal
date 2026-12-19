// src/lib/server/db/queries/expenseCategories.ts
//
// All Drizzle queries for the expense_categories table.

import { asc, count, eq } from 'drizzle-orm';
import { db } from '../index.js';
import { expenseCategories, expenses } from '../schema.js';
import type { ExpenseCategory, NewExpenseCategory } from '../schema.js';

/** Returns all categories in the order they were created. */
export function getExpenseCategories(): ExpenseCategory[] {
	return db.select().from(expenseCategories).orderBy(asc(expenseCategories.id)).all();
}

export function getExpenseCategoryById(id: number): ExpenseCategory | null {
	return db.select().from(expenseCategories).where(eq(expenseCategories.id, id)).get() ?? null;
}

/**
 * True when another category already has this name, ignoring case. Compared in JS
 * because SQLite's lower() only handles ASCII, not umlauts.
 * @param exceptId - the category being renamed
 */
export function expenseCategoryNameExists(name: string, exceptId?: number): boolean {
	const wanted = name.toLocaleLowerCase('de');
	return getExpenseCategories().some(
		(c) => c.id !== exceptId && c.name.toLocaleLowerCase('de') === wanted
	);
}

/** Number of expenses in a category. Used categories cannot be deleted (FK RESTRICT). */
export function countExpensesForCategory(id: number): number {
	const row = db.select({ n: count() }).from(expenses).where(eq(expenses.categoryId, id)).get();
	return row?.n ?? 0;
}

export function createExpenseCategory(name: string): ExpenseCategory {
	const now = Math.floor(Date.now() / 1000);
	return db
		.insert(expenseCategories)
		.values({ name, createdAt: now, updatedAt: now } satisfies NewExpenseCategory)
		.returning()
		.get();
}

export function renameExpenseCategory(id: number, name: string): void {
	db.update(expenseCategories)
		.set({ name, updatedAt: Math.floor(Date.now() / 1000) })
		.where(eq(expenseCategories.id, id))
		.run();
}

export function deleteExpenseCategory(id: number): void {
	db.delete(expenseCategories).where(eq(expenseCategories.id, id)).run();
}
