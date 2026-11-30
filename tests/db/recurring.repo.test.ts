import { beforeEach, describe, expect, it } from 'vitest';
import { upsertBudget } from '../../src/db/budgets.repo';
import { CatatkuDB, DEFAULT_WALLET_ID, seedInitialData } from '../../src/db/database';
import {
  createRecurringRule,
  deleteRecurringRule,
  recordDueRecurringRule,
} from '../../src/db/recurring.repo';

let testDb: CatatkuDB;

beforeEach(async () => {
  testDb = new CatatkuDB(`catatku-recurring-test-${crypto.randomUUID()}`);
  await seedInitialData(testDb);
});

describe('F8 — recurring repository', () => {
  it('creates, records a due rule (creating transaction + budgetAlert + advancing nextDate), and deletes', async () => {
    await upsertBudget(
      { categoryId: 'cat-tagihan', month: '2026-04', limitAmount: 1000000 },
      testDb,
    );

    const rule = await createRecurringRule(
      {
        title: 'Bayar Kos',
        type: 'expense',
        amount: 900000,
        categoryId: 'cat-tagihan',
        walletId: DEFAULT_WALLET_ID,
        frequency: 'monthly',
        nextDate: '2026-04-15',
        note: 'Kos bulanan',
      },
      testDb,
    );

    const recorded = await recordDueRecurringRule(rule.id, '2026-04-15', testDb);
    expect(recorded.transaction.amount).toBe(900000);
    expect(recorded.transaction.date).toBe('2026-04-15');
    expect(recorded.budgetAlert?.status).toBe('warning');
    expect(recorded.rule.nextDate).toBe('2026-05-15');

    const storedRule = await testDb.recurring.get(rule.id);
    expect(storedRule?.nextDate).toBe('2026-05-15');

    await deleteRecurringRule(rule.id, testDb);
    expect(await testDb.recurring.get(rule.id)).toBeUndefined();
  });
});
