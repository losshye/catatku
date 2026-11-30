import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CatatkuDB, DEFAULT_WALLET_ID, seedInitialData } from '../../src/db/database';
import {
  addTransaction,
  deleteTransaction,
  restoreTransaction,
  updateTransaction,
} from '../../src/db/transactions.repo';
import { createWallet } from '../../src/db/wallets.repo';
import { computeAllWalletBalances } from '../../src/domain/wallet';

describe('transactions repository', () => {
  let testDb: CatatkuDB;

  beforeEach(async () => {
    testDb = new CatatkuDB(`catatku-tx-${crypto.randomUUID()}`);
    await seedInitialData(testDb);
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('adds, edits across wallets, deletes, and restores with original id and createdAt', async () => {
    const bank = await createWallet(
      { name: 'BCA', type: 'bank', initialBalance: 500000 },
      testDb,
    );

    const created = await addTransaction(
      {
        type: 'expense',
        amount: 50000,
        categoryId: 'cat-makan',
        walletId: DEFAULT_WALLET_ID,
        toWalletId: null,
        date: '2026-11-30',
        note: 'Makan siang',
      },
      testDb,
    );

    await updateTransaction(
      created.id,
      {
        type: 'expense',
        amount: 75000,
        categoryId: 'cat-makan',
        walletId: bank.id,
        toWalletId: null,
        date: '2026-11-30',
        note: 'Makan malam',
      },
      testDb,
    );

    let wallets = await testDb.wallets.toArray();
    let txs = await testDb.transactions.toArray();
    let balances = computeAllWalletBalances(wallets, txs);
    expect(balances.get(DEFAULT_WALLET_ID)).toBe(0);
    expect(balances.get(bank.id)).toBe(425000);

    const removed = await deleteTransaction(created.id, testDb);
    expect(removed).toBeDefined();
    expect(await testDb.transactions.count()).toBe(0);

    await restoreTransaction(removed!, testDb);
    const restored = await testDb.transactions.get(created.id);
    expect(restored?.id).toBe(created.id);
    expect(restored?.createdAt).toBe(created.createdAt);

    wallets = await testDb.wallets.toArray();
    txs = await testDb.transactions.toArray();
    balances = computeAllWalletBalances(wallets, txs);
    expect(balances.get(bank.id)).toBe(425000);
  });
});
