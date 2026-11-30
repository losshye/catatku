import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORY_SEED } from '../../src/db/database';
import { buildTransactionRowModel } from '../../src/domain/transactionRow';
import type { Category, Transaction, Wallet } from '../../src/domain/types';

const categoriesById = new Map<string, Category>(
  DEFAULT_CATEGORY_SEED.map((c, idx) => [c.id, { ...c, createdAt: idx + 1 }]),
);
const walletsById = new Map<string, Wallet>([
  ['w-cash', { id: 'w-cash', name: 'Tunai', type: 'cash', initialBalance: 0, createdAt: 1 }],
  ['w-bank', { id: 'w-bank', name: 'BCA', type: 'bank', initialBalance: 0, createdAt: 2 }],
]);

describe('transactionRow display model', () => {
  it('formats transfer rows without duplicating source wallet in history subtitle and handles missing wallets safely', () => {
    const transfer: Transaction = {
      id: 't1',
      type: 'transfer',
      amount: 200000,
      categoryId: null,
      walletId: 'w-bank',
      toWalletId: 'w-cash',
      date: '2026-11-30',
      note: '',
      createdAt: 1,
    };

    const historyRow = buildTransactionRowModel(transfer, {
      categoriesById,
      walletsById,
      mode: 'history',
    });
    expect(historyRow).toMatchObject({
      title: 'Transfer BCA → Tunai',
      subtitle: 'Antar dompet',
      amountText: 'Rp 200.000',
      tone: 'neutral',
      iconType: 'transfer',
    });

    const missingWalletRow = buildTransactionRowModel(
      { ...transfer, walletId: 'missing', toWalletId: 'also-missing', note: 'Pindah' },
      { categoriesById, walletsById, mode: 'history' },
    );
    expect(missingWalletRow.title).toBe('Transfer Dompet → Dompet');
    expect(missingWalletRow.subtitle).toBe('Pindah');
  });

  it('formats expense and income with signed rupiah and home/history subtitles', () => {
    const expense: Transaction = {
      id: 't2',
      type: 'expense',
      amount: 35000,
      categoryId: 'cat-makan',
      walletId: 'w-cash',
      toWalletId: null,
      date: '2026-11-30',
      note: 'Bakso',
      createdAt: 2,
    };

    expect(
      buildTransactionRowModel(expense, {
        categoriesById,
        walletsById,
        mode: 'home',
        today: '2026-11-30',
      }),
    ).toMatchObject({
      title: 'Makan',
      subtitle: 'Hari ini · Bakso',
      amountText: '-Rp 35.000',
      tone: 'expense',
    });

    expect(
      buildTransactionRowModel(expense, { categoriesById, walletsById, mode: 'history' }),
    ).toMatchObject({
      subtitle: 'Tunai · Bakso',
    });
  });
});
