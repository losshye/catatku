import { describe, expect, it } from 'vitest';
import {
  parseSharedWalletPack,
  serializeSharedWalletPack,
} from '../../src/domain/sharedPack';
import type { Category, Transaction, Wallet } from '../../src/domain/types';

const sharedWallet: Wallet = {
  id: 'w-rumah',
  name: 'Kas Rumah Tangga',
  type: 'bank',
  initialBalance: 2_000_000,
  createdAt: 1000,
};

const categories: Category[] = [
  {
    id: 'cat-makan',
    name: 'Makan',
    icon: '🍽️',
    type: 'expense',
    isDefault: true,
    isHidden: false,
    createdAt: 1000,
  },
  {
    id: 'cat-unused',
    name: 'Hiburan',
    icon: '🎬',
    type: 'expense',
    isDefault: true,
    isHidden: false,
    createdAt: 1001,
  },
];

const transactions: Transaction[] = [
  {
    id: 'tx-1',
    type: 'expense',
    amount: 75_000,
    categoryId: 'cat-makan',
    walletId: 'w-rumah',
    toWalletId: null,
    date: '2026-04-14',
    note: 'Belanja sayur',
    createdAt: 2000,
  },
  {
    id: 'tx-private',
    type: 'expense',
    amount: 50_000,
    categoryId: 'cat-makan',
    walletId: 'w-pribadi',
    toWalletId: null,
    date: '2026-04-14',
    note: 'Pribadi',
    createdAt: 2001,
  },
  {
    id: 'tx-transfer',
    type: 'transfer',
    amount: 100_000,
    categoryId: null,
    walletId: 'w-rumah',
    toWalletId: 'w-pribadi',
    date: '2026-04-14',
    note: 'Transfer keluar',
    createdAt: 2002,
  },
];

describe('F14 — shared wallet pack serialize & parse', () => {
  it('serializes only the selected wallet non-transfer transactions and referenced categories', () => {
    const json = serializeSharedWalletPack({
      sharedBy: 'Dedi',
      wallet: sharedWallet,
      categories,
      transactions,
    });

    const parsed = parseSharedWalletPack(json);
    expect(parsed.kind).toBe('catatku-shared-wallet');
    expect(parsed.sharedBy).toBe('Dedi');
    expect(parsed.wallet.id).toBe('w-rumah');
    expect(parsed.transactions.map((t) => t.id)).toEqual(['tx-1']);
    expect(parsed.categories.map((c) => c.id)).toEqual(['cat-makan']);
  });

  it('rejects malformed or tampered shared packs', () => {
    expect(() => parseSharedWalletPack('bad json')).toThrow();
    expect(() =>
      parseSharedWalletPack(
        JSON.stringify({
          kind: 'catatku-shared-wallet',
          version: 1,
          sharedBy: 'Dedi',
          wallet: sharedWallet,
          categories: [],
          transactions: [{ ...transactions[0], amount: 10.5 }],
        }),
      ),
    ).toThrow();
  });
});
