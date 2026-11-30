import { beforeEach, describe, expect, it } from 'vitest';
import { CatatkuDB, seedInitialData } from '../../src/db/database';
import { createDebt, deleteDebt, recordDebtPayment } from '../../src/db/debts.repo';

let testDb: CatatkuDB;

beforeEach(async () => {
  testDb = new CatatkuDB(`catatku-debts-test-${crypto.randomUUID()}`);
  await seedInitialData(testDb);
});

describe('Feature 4 — debts repository', () => {
  it('creates a debt, records partial/full payment clamped at totalAmount, and deletes', async () => {
    const debt = await createDebt(
      {
        personName: 'Maya',
        direction: 'lent',
        totalAmount: 120_000,
        note: 'Patungan kopi',
      },
      testDb,
    );

    const partial = await recordDebtPayment(debt.id, 50_000, testDb);
    expect(partial.paidAmount).toBe(50_000);

    const settled = await recordDebtPayment(debt.id, 100_000, testDb);
    expect(settled.paidAmount).toBe(120_000);

    await deleteDebt(debt.id, testDb);
    expect(await testDb.debts.count()).toBe(0);
  });
});
