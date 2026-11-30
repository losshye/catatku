import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { upsertBudget } from '../../src/db/budgets.repo';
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

    const { transaction: created } = await addTransaction(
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

  it('evaluates 80% warning and 100% exceeded budget alerts atomically on add and update', async () => {
    await upsertBudget({ categoryId: 'cat-makan', month: '2026-11', limitAmount: 100000 }, testDb);
    await upsertBudget({ categoryId: 'cat-makan', month: '2026-10', limitAmount: 200000 }, testDb);

    // Below 80% -> null alert
    const first = await addTransaction(
      {
        type: 'expense',
        amount: 50000,
        categoryId: 'cat-makan',
        walletId: DEFAULT_WALLET_ID,
        toWalletId: null,
        date: '2026-11-10',
        note: '',
      },
      testDb,
    );
    expect(first.budgetAlert).toBeNull();

    // Crosses 80% -> warning alert
    const second = await addTransaction(
      {
        type: 'expense',
        amount: 35000,
        categoryId: 'cat-makan',
        walletId: DEFAULT_WALLET_ID,
        toWalletId: null,
        date: '2026-11-15',
        note: '',
      },
      testDb,
    );
    expect(second.budgetAlert).toEqual({
      categoryName: 'Makan',
      percent: 85,
      status: 'warning',
    });

    // Editing expense pushes over 100% -> exceeded alert
    const edited = await updateTransaction(
      second.transaction.id,
      {
        type: 'expense',
        amount: 60000,
        categoryId: 'cat-makan',
        walletId: DEFAULT_WALLET_ID,
        toWalletId: null,
        date: '2026-11-15',
        note: 'Revised',
      },
      testDb,
    );
    expect(edited.budgetAlert).toEqual({
      categoryName: 'Makan',
      percent: 110,
      status: 'exceeded',
    });

    // Backdated expense checks October budget (200k), not November (100k)
    const backdated = await addTransaction(
      {
        type: 'expense',
        amount: 160000,
        categoryId: 'cat-makan',
        walletId: DEFAULT_WALLET_ID,
        toWalletId: null,
        date: '2026-10-20',
        note: 'Oktober',
      },
      testDb,
    );
    expect(backdated.budgetAlert).toEqual({
      categoryName: 'Makan',
      percent: 80,
      status: 'warning',
    });

    // Transfer never triggers budget alert
    const bank = await createWallet({ name: 'BCA', type: 'bank', initialBalance: 500000 }, testDb);
    const transfer = await addTransaction(
      {
        type: 'transfer',
        amount: 200000,
        categoryId: null,
        walletId: bank.id,
        toWalletId: DEFAULT_WALLET_ID,
        date: '2026-11-20',
        note: '',
      },
      testDb,
    );
    expect(transfer.budgetAlert).toBeNull();
  });

  it('records an optional transfer adminFee atomically as a linked expense on the source wallet', async () => {
    const bank = await createWallet({ name: 'BCA', type: 'bank', initialBalance: 500000 }, testDb);

    await addTransaction(
      {
        type: 'transfer',
        amount: 100000,
        categoryId: null,
        walletId: bank.id,
        toWalletId: DEFAULT_WALLET_ID,
        date: '2026-11-22',
        note: 'Top up',
        adminFee: 2500,
      },
      testDb,
    );

    const all = await testDb.transactions.orderBy('createdAt').toArray();
    expect(all).toHaveLength(2);
    expect(all[0]).toMatchObject({ type: 'transfer', amount: 100000, walletId: bank.id });
    expect(all[1]).toMatchObject({
      type: 'expense',
      amount: 2500,
      walletId: bank.id,
      toWalletId: null,
      note: 'Biaya admin transfer',
    });
  });
});
