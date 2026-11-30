import { describe, expect, it } from 'vitest';
import { computeCategoryBreakdown, computeSixMonthTrend } from '../../src/domain/report';
import type { Category, Transaction } from '../../src/domain/types';

const categories: Category[] = [
  {
    id: 'cat-makan',
    name: 'Makan',
    icon: '🍽️',
    type: 'expense',
    isDefault: true,
    isHidden: false,
    createdAt: 1,
  },
  {
    id: 'cat-transport',
    name: 'Transportasi',
    icon: '🚌',
    type: 'expense',
    isDefault: true,
    isHidden: false,
    createdAt: 2,
  },
  {
    id: 'cat-gaji',
    name: 'Gaji',
    icon: '💼',
    type: 'income',
    isDefault: true,
    isHidden: false,
    createdAt: 3,
  },
];

const categoriesById = new Map(categories.map((c) => [c.id, c]));

const sampleTxs: Transaction[] = [
  {
    id: '1',
    type: 'expense',
    amount: 300000,
    categoryId: 'cat-makan',
    walletId: 'w-1',
    toWalletId: null,
    date: '2026-02-05',
    note: '',
    createdAt: 10,
  },
  {
    id: '2',
    type: 'expense',
    amount: 100000,
    categoryId: 'cat-transport',
    walletId: 'w-1',
    toWalletId: null,
    date: '2026-02-06',
    note: '',
    createdAt: 20,
  },
  {
    id: '3',
    type: 'income',
    amount: 5000000,
    categoryId: 'cat-gaji',
    walletId: 'w-1',
    toWalletId: null,
    date: '2026-02-01',
    note: '',
    createdAt: 30,
  },
  {
    id: '4',
    type: 'transfer',
    amount: 1000000,
    categoryId: null,
    walletId: 'w-1',
    toWalletId: 'w-2',
    date: '2026-02-07',
    note: '',
    createdAt: 40,
  },
  {
    id: '5',
    type: 'expense',
    amount: 200000,
    categoryId: 'cat-makan',
    walletId: 'w-1',
    toWalletId: null,
    date: '2025-11-15',
    note: '',
    createdAt: 50,
  },
];

describe('F7 — computeCategoryBreakdown', () => {
  it('groups expenses by category sorted descending and excludes income and transfers', () => {
    const result = computeCategoryBreakdown(sampleTxs, categoriesById, '2026-02');
    expect(result).toEqual([
      { categoryId: 'cat-makan', categoryName: 'Makan', total: 300000, sharePercent: 75 },
      { categoryId: 'cat-transport', categoryName: 'Transportasi', total: 100000, sharePercent: 25 },
    ]);
  });

  it('returns empty list when month has no expenses', () => {
    expect(computeCategoryBreakdown(sampleTxs, categoriesById, '2026-01')).toEqual([]);
  });

  it('attributes split transaction amounts to each split category', () => {
    const splitTx: Transaction = {
      id: 'split-1',
      type: 'expense',
      amount: 200_000,
      categoryId: 'cat-makan',
      walletId: 'w-1',
      toWalletId: null,
      date: '2026-03-10',
      note: 'Supermarket',
      createdAt: 100,
      splits: [
        { categoryId: 'cat-makan', amount: 150_000 },
        { categoryId: 'cat-transport', amount: 50_000 },
      ],
    };

    expect(computeCategoryBreakdown([splitTx], categoriesById, '2026-03')).toEqual([
      { categoryId: 'cat-makan', categoryName: 'Makan', total: 150_000, sharePercent: 75 },
      { categoryId: 'cat-transport', categoryName: 'Transportasi', total: 50_000, sharePercent: 25 },
    ]);
  });
});

describe('F7 — computeSixMonthTrend', () => {
  it('computes 6 consecutive months across year rollover and excludes transfers', () => {
    const trend = computeSixMonthTrend(sampleTxs, '2026-02');
    expect(trend.map((m) => m.month)).toEqual([
      '2025-09',
      '2025-10',
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
    expect(trend[2]).toMatchObject({ month: '2025-11', income: 0, expense: 200000, net: -200000 });
    expect(trend[5]).toMatchObject({
      month: '2026-02',
      income: 5000000,
      expense: 400000,
      net: 4600000,
    });
  });
});
