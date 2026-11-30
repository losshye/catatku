import { beforeEach, describe, expect, it } from 'vitest';
import { CatatkuDB, seedInitialData } from '../../src/db/database';
import {
  contributeSavingsGoal,
  createSavingsGoal,
  deleteSavingsGoal,
} from '../../src/db/savings.repo';

let testDb: CatatkuDB;

beforeEach(async () => {
  testDb = new CatatkuDB(`catatku-savings-test-${crypto.randomUUID()}`);
  await seedInitialData(testDb);
});

describe('F12 — savings repository', () => {
  it('creates a goal, applies positive and negative contributions clamped at 0, and deletes', async () => {
    const goal = await createSavingsGoal(
      {
        name: 'Liburan Bali',
        targetAmount: 5_000_000,
        currentAmount: 500_000,
        targetDate: '2026-08-17',
      },
      testDb,
    );

    const added = await contributeSavingsGoal(goal.id, 1_000_000, testDb);
    expect(added.currentAmount).toBe(1_500_000);

    const withdrawn = await contributeSavingsGoal(goal.id, -2_000_000, testDb);
    expect(withdrawn.currentAmount).toBe(0);

    await deleteSavingsGoal(goal.id, testDb);
    expect(await testDb.savingsGoals.get(goal.id)).toBeUndefined();
  });
});
