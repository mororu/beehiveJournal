// src/lib/server/db/queries/expenses.ts
//
// All Drizzle queries for the expenses table.

import { desc, eq, getTableColumns } from 'drizzle-orm';
import { db } from '../index.js';
import { expenseCategories, expenses } from '../schema.js';
import type { Expense, NewExpense } from '../schema.js';

export type ExpenseView = Expense & { categoryName: string };

/** Returns all expenses with their category name, newest first. */
export function getExpenses(): ExpenseView[] {
	return db
		.select({ ...getTableColumns(expenses), categoryName: expenseCategories.name })
		.from(expenses)
		.innerJoin(expenseCategories, eq(expenses.categoryId, expenseCategories.id))
		.orderBy(desc(expenses.spentAt), desc(expenses.id))
		.all();
}

/** Inserts a new expense and returns the created row. */
export function createExpense(data: {
	spentAt: number;
	priceChf: number;
	categoryId: number;
	notes: string | null;
}): Expense {
	return db
		.insert(expenses)
		.values({ ...data, createdAt: Math.floor(Date.now() / 1000) } satisfies NewExpense)
		.returning()
		.get();
}

/** Deletes an expense by ID. Returns true if a row was deleted. */
export function deleteExpense(id: number): boolean {
	const result = db
		.delete(expenses)
		.where(eq(expenses.id, id))
		.returning({ id: expenses.id })
		.get();
	return result !== undefined;
}
