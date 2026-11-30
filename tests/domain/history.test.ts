import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORY_SEED } from '../../src/db/database';
import { filterAndGroupTransactions } from '../../src/domain/history';
import type { Category, Transaction } from '../../src/domain/types';

const categoriesById = new Map<string, Category>(
  DEFAULT_CATEGORY_SEED.map((c, idx) => [c.id, { ...c, createdAt: idx + 1 }]),
);

const txs: Transaction[] = [
  {
    id: 't1',
    type: 'expense',
    amount: 35000,
    categoryId: 'cat-makan',
    walletId: 'w-cash',
    toWalletId: null,
    date: '2026-11-30',
    note: 'Nasi padang',
    createdAt: 100,
  },
  {
    id: 't2',
    type: 'transfer',
    amount: 200000,
    categoryId: null,
    walletId: 'w-bank',
    toWalletId: 'w-cash',
    date: '2026-11-30',
    note: 'Tarik ATM',
    createdAt: 200,
  },
  {
    id: 't3',
    type: 'income',
    amount: 5000000,
    categoryId: 'cat-gaji',
    walletId: 'w-bank',
    toWalletId: null,
    date: '2026-11-28',
    note: 'Gaji November',
    createdAt: 50,
  },
];

describe('history domain', () => {
  it('groups transactions by day newest first and excludes transfers from daily expense/income totals', () => {
    const groups = filterAndGroupTransactions(txs, {}, categoriesById);
    expect(groups).toHaveLength(2);
    expect(groups[0].date).toBe('2026-11-30');
    expect(groups[0].items.map((i) => i.id)).toEqual(['t2', 't1']);
    expect(groups[0].totalExpense).toBe(35000);
    expect(groups[0].totalIncome).toBe(0);
    expect(groups[1].date).toBe('2026-11-28');
    expect(groups[1].totalIncome).toBe(5000000);
  });

  it('filters by date range, category, wallet (including transfer destination), and text query', () => {
    const byWallet = filterAndGroupTransactions(txs, { walletId: 'w-cash' }, categoriesById);
    expect(byWallet[0].items.map((i) => i.id)).toEqual(['t2', 't1']);

    const byCategory = filterAndGroupTransactions(
      txs,
      { categoryId: 'cat-makan' },
      categoriesById,
    );
    expect(byCategory).toHaveLength(1);
    expect(byCategory[0].items.map((i) => i.id)).toEqual(['t1']);

    const byDate = filterAndGroupTransactions(
      txs,
      { startDate: '2026-11-28', endDate: '2026-11-28' },
      categoriesById,
    );
    expect(byDate).toHaveLength(1);
    expect(byDate[0].items[0].id).toBe('t3');

    const byQuery = filterAndGroupTransactions(txs, { query: 'padang' }, categoriesById);
    expect(byQuery).toHaveLength(1);
    expect(byQuery[0].items[0].id).toBe('t1');
  });
});
