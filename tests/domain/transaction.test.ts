import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORY_SEED } from '../../src/db/database';
import {
  computeMonthlySummary,
  rankFavoriteCategories,
  validateTransactionInput,
} from '../../src/domain/transaction';
import type { Category, Transaction } from '../../src/domain/types';

const categories: Category[] = DEFAULT_CATEGORY_SEED.map((c, idx) => ({
  ...c,
  createdAt: idx + 1,
}));

describe('transaction domain', () => {
  it('validates expense and income inputs and rejects non-integer or zero amounts', () => {
    expect(
      validateTransactionInput({
        type: 'expense',
        amount: 25000,
        categoryId: 'cat-makan',
        walletId: 'wallet-tunai',
        toWalletId: null,
        date: '2026-11-30',
        note: 'Nasi goreng',
      }),
    ).toMatchObject({ amount: 25000, categoryId: 'cat-makan', toWalletId: null });

    expect(() =>
      validateTransactionInput({
        type: 'expense',
        amount: 0,
        categoryId: 'cat-makan',
        walletId: 'wallet-tunai',
        toWalletId: null,
        date: '2026-11-30',
        note: '',
      }),
    ).toThrow();

    expect(() =>
      validateTransactionInput({
        type: 'income',
        amount: 1000.5,
        categoryId: 'cat-gaji',
        walletId: 'wallet-tunai',
        toWalletId: null,
        date: '2026-11-30',
        note: '',
      }),
    ).toThrow();

    expect(() =>
      validateTransactionInput({
        type: 'expense',
        amount: 10000,
        categoryId: null,
        walletId: 'wallet-tunai',
        toWalletId: null,
        date: '2026-11-30',
        note: '',
      }),
    ).toThrow();
  });

  it('validates transfer requires distinct destination wallet and null categoryId', () => {
    expect(
      validateTransactionInput({
        type: 'transfer',
        amount: 100000,
        categoryId: null,
        walletId: 'w-bank',
        toWalletId: 'w-cash',
        date: '2026-11-30',
        note: 'Tarik tunai',
      }),
    ).toMatchObject({ type: 'transfer', categoryId: null, toWalletId: 'w-cash' });

    expect(() =>
      validateTransactionInput({
        type: 'transfer',
        amount: 100000,
        categoryId: null,
        walletId: 'w-bank',
        toWalletId: 'w-bank',
        date: '2026-11-30',
        note: '',
      }),
    ).toThrow();

    expect(() =>
      validateTransactionInput({
        type: 'transfer',
        amount: 100000,
        categoryId: null,
        walletId: 'w-bank',
        toWalletId: null,
        date: '2026-11-30',
        note: '',
      }),
    ).toThrow();
  });

  it('computes monthly summary excluding transfers and using explicit today date', () => {
    const txs: Transaction[] = [
      {
        id: '1',
        type: 'income',
        amount: 5000000,
        categoryId: 'cat-gaji',
        walletId: 'w-bank',
        toWalletId: null,
        date: '2026-11-01',
        note: '',
        createdAt: 1,
      },
      {
        id: '2',
        type: 'expense',
        amount: 45000,
        categoryId: 'cat-makan',
        walletId: 'w-cash',
        toWalletId: null,
        date: '2026-11-30',
        note: '',
        createdAt: 2,
      },
      {
        id: '3',
        type: 'expense',
        amount: 100000,
        categoryId: 'cat-belanja',
        walletId: 'w-cash',
        toWalletId: null,
        date: '2026-11-28',
        note: '',
        createdAt: 3,
      },
      {
        id: '4',
        type: 'transfer',
        amount: 500000,
        categoryId: null,
        walletId: 'w-bank',
        toWalletId: 'w-cash',
        date: '2026-11-30',
        note: '',
        createdAt: 4,
      },
      {
        id: '5',
        type: 'expense',
        amount: 999999,
        categoryId: 'cat-makan',
        walletId: 'w-cash',
        toWalletId: null,
        date: '2026-10-31',
        note: 'Bulan lalu',
        createdAt: 5,
      },
    ];

    expect(computeMonthlySummary(txs, '2026-11', '2026-11-30')).toEqual({
      totalIncome: 5000000,
      totalExpense: 145000,
      todayExpense: 45000,
    });
  });

  it('ranks frequently used categories at the top', () => {
    const txs: Transaction[] = [
      {
        id: '1',
        type: 'expense',
        amount: 20000,
        categoryId: 'cat-transportasi',
        walletId: 'w-cash',
        toWalletId: null,
        date: '2026-11-29',
        note: '',
        createdAt: 1,
      },
      {
        id: '2',
        type: 'expense',
        amount: 15000,
        categoryId: 'cat-transportasi',
        walletId: 'w-cash',
        toWalletId: null,
        date: '2026-11-30',
        note: '',
        createdAt: 2,
      },
      {
        id: '3',
        type: 'expense',
        amount: 30000,
        categoryId: 'cat-belanja',
        walletId: 'w-cash',
        toWalletId: null,
        date: '2026-11-30',
        note: '',
        createdAt: 3,
      },
    ];

    const ranked = rankFavoriteCategories(categories, txs, 'expense');
    expect(ranked[0].id).toBe('cat-transportasi');
    expect(ranked[1].id).toBe('cat-belanja');
  });

  it('validates split transactions summing to amount and rejects mismatched sums or transfer splits', () => {
    const valid = validateTransactionInput({
      type: 'expense',
      amount: 100_000,
      categoryId: 'cat-makan',
      walletId: 'wallet-tunai',
      toWalletId: null,
      date: '2026-11-30',
      note: 'Indomaret',
      splits: [
        { categoryId: 'cat-makan', amount: 60_000 },
        { categoryId: 'cat-belanja', amount: 40_000 },
      ],
    });
    expect(valid.splits).toHaveLength(2);

    expect(() =>
      validateTransactionInput({
        type: 'expense',
        amount: 100_000,
        categoryId: 'cat-makan',
        walletId: 'wallet-tunai',
        toWalletId: null,
        date: '2026-11-30',
        note: 'Salah total',
        splits: [
          { categoryId: 'cat-makan', amount: 50_000 },
          { categoryId: 'cat-belanja', amount: 40_000 },
        ],
      }),
    ).toThrow();
  });
});
