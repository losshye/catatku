import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { upsertBudget } from '../../src/db/budgets.repo';
import { CatatkuDB, DEFAULT_WALLET_ID, seedInitialData } from '../../src/db/database';
import {
  deriveBudgetReadModel,
  deriveHistoryGroups,
  deriveHomeReadModel,
  loadLedgerSnapshot,
} from '../../src/db/ledger';
import { addTransaction } from '../../src/db/transactions.repo';
import { createWallet } from '../../src/db/wallets.repo';

describe('ledger read-model', () => {
  let testDb: CatatkuDB;

  beforeEach(async () => {
    testDb = new CatatkuDB(`catatku-ledger-${crypto.randomUUID()}`);
    await seedInitialData(testDb);
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('derives consistent home, budget, and history read-models from one snapshot', async () => {
    const bank = await createWallet({ name: 'BCA', type: 'bank', initialBalance: 500000 }, testDb);
    await upsertBudget({ categoryId: 'cat-makan', month: '2026-11', limitAmount: 100000 }, testDb);

    await addTransaction(
      {
        type: 'expense',
        amount: 40000,
        categoryId: 'cat-makan',
        walletId: DEFAULT_WALLET_ID,
        toWalletId: null,
        date: '2026-11-30',
        note: 'Soto',
      },
      testDb,
    );
    await addTransaction(
      {
        type: 'transfer',
        amount: 100000,
        categoryId: null,
        walletId: bank.id,
        toWalletId: DEFAULT_WALLET_ID,
        date: '2026-11-30',
        note: 'ATM',
      },
      testDb,
    );

    const snapshot = await loadLedgerSnapshot(testDb);
    expect(snapshot.totalBalance).toBe(460000);
    expect(snapshot.balances.get(DEFAULT_WALLET_ID)).toBe(60000);
    expect(snapshot.balances.get(bank.id)).toBe(400000);

    const home = deriveHomeReadModel(snapshot, '2026-11-30');
    expect(home.summary.totalExpense).toBe(40000);
    expect(home.summary.todayExpense).toBe(40000);
    expect(home.totalRemainingBudget).toBe(60000);
    expect(home.recentFive).toHaveLength(2);

    const decBudget = deriveBudgetReadModel(snapshot, '2026-12');
    expect(decBudget.progressList).toHaveLength(0);
    expect(decBudget.hasPreviousMonthBudgets).toBe(true);

    const groups = deriveHistoryGroups(snapshot, { query: 'soto' });
    expect(groups).toHaveLength(1);
    expect(groups[0].items).toHaveLength(1);
  });
});
