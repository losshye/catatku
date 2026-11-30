import { getPreviousMonthKey, toMonthKey } from './date';
import type { Category, Transaction } from './types';

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  total: number;
  sharePercent: number;
}

export interface MonthlyTrendPoint {
  month: string;
  income: number;
  expense: number;
  net: number;
}

export function computeCategoryBreakdown(
  transactions: Transaction[],
  categoriesById: Map<string, Category>,
  month: string,
): CategoryBreakdownItem[] {
  const totals = new Map<string, number>();
  let grandTotal = 0;

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (toMonthKey(tx.date) !== month) continue;
    const catId = tx.categoryId ?? 'cat-lainnya';
    totals.set(catId, (totals.get(catId) ?? 0) + tx.amount);
    grandTotal += tx.amount;
  }

  if (grandTotal === 0) return [];

  return Array.from(totals.entries())
    .map(([categoryId, total]) => ({
      categoryId,
      categoryName: categoriesById.get(categoryId)?.name ?? 'Lainnya',
      total,
      sharePercent: Math.round((total * 100) / grandTotal),
    }))
    .toSorted((a, b) => b.total - a.total);
}

export function computeSixMonthTrend(
  transactions: Transaction[],
  endMonth: string,
): MonthlyTrendPoint[] {
  const months: string[] = [];
  let cursor = endMonth;
  for (let i = 0; i < 6; i += 1) {
    months.unshift(cursor);
    cursor = getPreviousMonthKey(cursor);
  }

  const byMonth = new Map<string, MonthlyTrendPoint>(
    months.map((m) => [m, { month: m, income: 0, expense: 0, net: 0 }]),
  );

  for (const tx of transactions) {
    if (tx.type === 'transfer') continue;
    const bucket = byMonth.get(toMonthKey(tx.date));
    if (!bucket) continue;
    if (tx.type === 'income') {
      bucket.income += tx.amount;
    } else if (tx.type === 'expense') {
      bucket.expense += tx.amount;
    }
    bucket.net = bucket.income - bucket.expense;
  }

  return months.map((m) => byMonth.get(m)!);
}
