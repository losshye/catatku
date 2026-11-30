import { describe, expect, it } from 'vitest';
import type { Transaction, Wallet } from '../../src/domain/types';
import { computeAllWalletBalances, computeWalletBalance } from '../../src/domain/wallet';

const cashWallet: Wallet = {
  id: 'w-cash',
  name: 'Tunai',
  type: 'cash',
  initialBalance: 100000,
  createdAt: 1,
};

const bankWallet: Wallet = {
  id: 'w-bank',
  name: 'BCA',
  type: 'bank',
  initialBalance: 500000,
  createdAt: 2,
};

describe('wallet domain', () => {
  it('computes balance as initialBalance + income - expense', () => {
    const txs: Transaction[] = [
      {
        id: 't1',
        type: 'income',
        amount: 250000,
        categoryId: 'cat-gaji',
        walletId: 'w-cash',
        toWalletId: null,
        date: '2026-11-30',
        note: '',
        createdAt: 10,
      },
      {
        id: 't2',
        type: 'expense',
        amount: 75000,
        categoryId: 'cat-makan',
        walletId: 'w-cash',
        toWalletId: null,
        date: '2026-11-30',
        note: '',
        createdAt: 11,
      },
    ];

    expect(computeWalletBalance(cashWallet, txs)).toBe(275000);
  });

  it('handles transfers by subtracting source wallet and adding destination wallet without changing total', () => {
    const txs: Transaction[] = [
      {
        id: 't-transfer',
        type: 'transfer',
        amount: 150000,
        categoryId: null,
        walletId: 'w-bank',
        toWalletId: 'w-cash',
        date: '2026-11-30',
        note: 'Tarik tunai',
        createdAt: 12,
      },
    ];

    const balances = computeAllWalletBalances([cashWallet, bankWallet], txs);
    expect(balances.get('w-bank')).toBe(350000);
    expect(balances.get('w-cash')).toBe(250000);
    expect((balances.get('w-bank') ?? 0) + (balances.get('w-cash') ?? 0)).toBe(600000);
  });

  it('reflects initialBalance changes immediately', () => {
    const updatedCash: Wallet = { ...cashWallet, initialBalance: 300000 };
    expect(computeWalletBalance(updatedCash, [])).toBe(300000);
  });
});
