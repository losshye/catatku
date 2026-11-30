import { getPreviousMonthKey } from '../domain/date';
import { assertValidRupiah } from '../domain/money';
import type { Budget } from '../domain/types';
import { type CatatkuDB, db } from './database';
import { getActiveVaultKey, mutateActiveVaultData } from './vault';

export interface UpsertBudgetInput {
  categoryId: string;
  month: string;
  limitAmount: number;
}

export async function upsertBudget(
  input: UpsertBudgetInput,
  database: CatatkuDB = db,
): Promise<Budget> {
  if (!/^\d{4}-\d{2}$/.test(input.month)) {
    throw new Error('Format bulan anggaran tidak valid.');
  }
  const limitAmount = assertValidRupiah(input.limitAmount);

  if (getActiveVaultKey(database)) {
    return mutateActiveVaultData(database, (data) => {
      const cat = data.categories.find((c) => c.id === input.categoryId);
      if (!cat) throw new Error('Kategori tidak ditemukan.');
      if (cat.type === 'income') {
        throw new Error('Anggaran hanya bisa dibuat untuk kategori pengeluaran.');
      }
      const idx = data.budgets.findIndex(
        (b) => b.categoryId === input.categoryId && b.month === input.month,
      );
      const budget: Budget =
        idx !== -1
          ? { ...data.budgets[idx], limitAmount }
          : {
              id: `budget-${crypto.randomUUID()}`,
              categoryId: input.categoryId,
              month: input.month,
              limitAmount,
            };
      if (idx !== -1) {
        data.budgets[idx] = budget;
      } else {
        data.budgets.push(budget);
      }
      return budget;
    });
  }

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
  if (getActiveVaultKey(database)) {
    await mutateActiveVaultData(database, (data) => {
      data.budgets = data.budgets.filter((b) => b.id !== id);
    });
    return;
  }
  await database.budgets.delete(id);
}

export async function copyBudgetsFromPreviousMonth(
  targetMonth: string,
  database: CatatkuDB = db,
): Promise<Budget[]> {
  if (getActiveVaultKey(database)) {
    return mutateActiveVaultData(database, (data) => {
      const existingTarget = data.budgets.filter((b) => b.month === targetMonth);
      if (existingTarget.length > 0) return existingTarget;
      const prevMonth = getPreviousMonthKey(targetMonth);
      const prevBudgets = data.budgets.filter((b) => b.month === prevMonth);
      if (prevBudgets.length === 0) return [];
      const copied: Budget[] = prevBudgets.map((b) => ({
        id: `budget-${crypto.randomUUID()}`,
        categoryId: b.categoryId,
        month: targetMonth,
        limitAmount: b.limitAmount,
      }));
      data.budgets.push(...copied);
      return copied;
    });
  }
  const existingTarget = await database.budgets.where('month').equals(targetMonth).toArray();
  if (existingTarget.length > 0) {
    return existingTarget;
  }

  const prevMonth = getPreviousMonthKey(targetMonth);
  const prevBudgets = await database.budgets.where('month').equals(prevMonth).toArray();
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
