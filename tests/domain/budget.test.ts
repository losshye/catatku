import { describe, expect, it } from 'vitest';
import {
  computeBudgetProgress,
  computeTotalRemainingBudget,
} from '../../src/domain/budget';
import type { Budget, Transaction } from '../../src/domain/types';

describe('budget domain', () => {
  const makanBudget: Budget = {
    id: 'b-1',
    categoryId: 'cat-makan',
    month: '2026-11',
    limitAmount: 100000,
  };

  it('counts only expense transactions for matching category and month, ignoring transfers and income', () => {
    const txs: Transaction[] = [
      {
        id: '1',
        type: 'expense',
        amount: 40000,
        categoryId: 'cat-makan',
        walletId: 'w-1',
        toWalletId: null,
        date: '2026-11-10',
        note: '',
        createdAt: 1,
      },
      {
        id: '2',
        type: 'income',
        amount: 90000,
        categoryId: 'cat-makan',
        walletId: 'w-1',
        toWalletId: null,
        date: '2026-11-11',
        note: '',
        createdAt: 2,
      },
      {
        id: '3',
        type: 'transfer',
        amount: 90000,
        categoryId: null,
        walletId: 'w-1',
        toWalletId: 'w-2',
        date: '2026-11-12',
        note: '',
        createdAt: 3,
      },
      {
        id: '4',
        type: 'expense',
        amount: 90000,
        categoryId: 'cat-makan',
        walletId: 'w-1',
        toWalletId: null,
        date: '2026-10-31',
        note: 'Bulan lalu',
        createdAt: 4,
      },
    ];

    const progress = computeBudgetProgress(makanBudget, txs);
    expect(progress.spent).toBe(40000);
    expect(progress.remaining).toBe(60000);
    expect(progress.percent).toBe(40);
    expect(progress.status).toBe('normal');
  });

  it('triggers warning at exact 80% and exceeded at 100% without false rounding', () => {
    const budget300k: Budget = {
      id: 'b-300',
      categoryId: 'cat-makan',
      month: '2026-11',
      limitAmount: 300000,
    };

    const justBelow80: Transaction[] = [
      {
        id: 't1',
        type: 'expense',
        amount: 239999,
        categoryId: 'cat-makan',
        walletId: 'w-1',
        toWalletId: null,
        date: '2026-11-15',
        note: '',
        createdAt: 1,
      },
    ];
    expect(computeBudgetProgress(budget300k, justBelow80).status).toBe('normal');

    const exact80: Transaction[] = [
      {
        id: 't2',
        type: 'expense',
        amount: 80000,
        categoryId: 'cat-makan',
        walletId: 'w-1',
        toWalletId: null,
        date: '2026-11-15',
        note: '',
        createdAt: 1,
      },
    ];
    expect(computeBudgetProgress(makanBudget, exact80)).toMatchObject({
      spent: 80000,
      remaining: 20000,
      percent: 80,
      status: 'warning',
    });

    const over100: Transaction[] = [
      {
        id: 't3',
        type: 'expense',
        amount: 120000,
        categoryId: 'cat-makan',
        walletId: 'w-1',
        toWalletId: null,
        date: '2026-11-15',
        note: '',
        createdAt: 1,
      },
    ];
    expect(computeBudgetProgress(makanBudget, over100)).toMatchObject({
      spent: 120000,
      remaining: -20000,
      percent: 120,
      status: 'exceeded',
    });
  });

  it('computes total remaining budget across categories', () => {
    const p1 = computeBudgetProgress(makanBudget, [
      {
        id: 't1',
        type: 'expense',
        amount: 30000,
        categoryId: 'cat-makan',
        walletId: 'w-1',
        toWalletId: null,
        date: '2026-11-15',
        note: '',
        createdAt: 1,
      },
    ]);
    const p2 = computeBudgetProgress(
      { id: 'b-2', categoryId: 'cat-transportasi', month: '2026-11', limitAmount: 50000 },
      [
        {
          id: 't2',
          type: 'expense',
          amount: 60000,
          categoryId: 'cat-transportasi',
          walletId: 'w-1',
          toWalletId: null,
          date: '2026-11-15',
          note: '',
          createdAt: 2,
        },
      ],
    );

    expect(computeTotalRemainingBudget([p1, p2])).toBe(60000);
  });
});
