import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  copyBudgetsFromPreviousMonth,
  deleteBudget,
  listBudgetsByMonth,
  upsertBudget,
} from '../../src/db/budgets.repo';
import { CatatkuDB, seedInitialData } from '../../src/db/database';

describe('budgets repository', () => {
  let testDb: CatatkuDB;

  beforeEach(async () => {
    testDb = new CatatkuDB(`catatku-budgets-${crypto.randomUUID()}`);
    await seedInitialData(testDb);
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('upserts budgets for expense categories and rejects income-only categories or invalid amounts', async () => {
    const created = await upsertBudget(
      { categoryId: 'cat-makan', month: '2026-11', limitAmount: 500000 },
      testDb,
    );
    const updated = await upsertBudget(
      { categoryId: 'cat-makan', month: '2026-11', limitAmount: 600000 },
      testDb,
    );
    expect(updated.id).toBe(created.id);
    expect(updated.limitAmount).toBe(600000);

    await expect(
      upsertBudget({ categoryId: 'cat-gaji', month: '2026-11', limitAmount: 500000 }, testDb),
    ).rejects.toThrow(/pengeluaran/i);

    await expect(
      upsertBudget({ categoryId: 'cat-makan', month: '2026-11', limitAmount: 0 }, testDb),
    ).rejects.toThrow();

    await expect(
      upsertBudget({ categoryId: 'cat-makan', month: '2026-11', limitAmount: 100.5 }, testDb),
    ).rejects.toThrow();
  });

  it('copies budgets from previous month with one action without overwriting existing target month', async () => {
    await upsertBudget({ categoryId: 'cat-makan', month: '2026-11', limitAmount: 500000 }, testDb);
    await upsertBudget(
      { categoryId: 'cat-transportasi', month: '2026-11', limitAmount: 200000 },
      testDb,
    );

    const copied = await copyBudgetsFromPreviousMonth('2026-12', testDb);
    expect(copied).toHaveLength(2);

    const decBudgets = await listBudgetsByMonth('2026-12', testDb);
    expect(decBudgets).toHaveLength(2);
    expect(decBudgets.find((b) => b.categoryId === 'cat-makan')?.limitAmount).toBe(500000);

    // Deleting works cleanly
    await deleteBudget(decBudgets[0].id, testDb);
    expect(await listBudgetsByMonth('2026-12', testDb)).toHaveLength(1);
  });
});
