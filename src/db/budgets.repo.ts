import { getPreviousMonthKey } from '../domain/date';
import { assertValidRupiah } from '../domain/money';
import type { Budget } from '../domain/types';
import { type CatatkuDB, db } from './database';

export interface UpsertBudgetInput {
  categoryId: string;
  month: string;
  limitAmount: number;
}

export async function listBudgetsByMonth(
  month: string,
  database: CatatkuDB = db,
): Promise<Budget[]> {
  return database.budgets.where('month').equals(month).toArray();
}

export async function upsertBudget(
  input: UpsertBudgetInput,
  database: CatatkuDB = db,
): Promise<Budget> {
  if (!/^\d{4}-\d{2}$/.test(input.month)) {
    throw new Error('Format bulan anggaran tidak valid.');
  }
  const limitAmount = assertValidRupiah(input.limitAmount);

  const category = await database.categories.get(input.categoryId);
  if (!category) {
    throw new Error('Kategori tidak ditemukan.');
  }
  if (category.type === 'income') {
    throw new Error('Anggaran hanya bisa dibuat untuk kategori pengeluaran.');
  }

  const existing = await database.budgets
    .where('[categoryId+month]')
    .equals([input.categoryId, input.month])
    .first();

  const budget: Budget = existing
    ? { ...existing, limitAmount }
    : {
        id: `budget-${crypto.randomUUID()}`,
        categoryId: input.categoryId,
        month: input.month,
        limitAmount,
      };

  await database.budgets.put(budget);
  return budget;
}

export async function deleteBudget(id: string, database: CatatkuDB = db): Promise<void> {
  await database.budgets.delete(id);
}

export async function copyBudgetsFromPreviousMonth(
  targetMonth: string,
  database: CatatkuDB = db,
): Promise<Budget[]> {
  const existingTarget = await listBudgetsByMonth(targetMonth, database);
  if (existingTarget.length > 0) {
    return existingTarget;
  }

  const prevMonth = getPreviousMonthKey(targetMonth);
  const prevBudgets = await listBudgetsByMonth(prevMonth, database);
  if (prevBudgets.length === 0) {
    return [];
  }

  const copied: Budget[] = prevBudgets.map((b) => ({
    id: `budget-${crypto.randomUUID()}`,
    categoryId: b.categoryId,
    month: targetMonth,
    limitAmount: b.limitAmount,
  }));

  await database.budgets.bulkPut(copied);
  return copied;
}
