import { describe, expect, it } from 'vitest';
import { computeSavingsProgress, validateSavingsGoalInput } from '../../src/domain/savings';
import type { SavingsGoal } from '../../src/domain/types';

describe('F12 — savings goal domain logic', () => {
  it('validates savings goal inputs and rejects invalid amounts or dates', () => {
    const valid = validateSavingsGoalInput({
      name: '  Dana Darurat  ',
      targetAmount: 10_000_000,
      currentAmount: 2_500_000,
      targetDate: '2026-12-31',
    });
    expect(valid).toEqual({
      name: 'Dana Darurat',
      targetAmount: 10_000_000,
      currentAmount: 2_500_000,
      targetDate: '2026-12-31',
    });

    expect(() =>
      validateSavingsGoalInput({
        name: '',
        targetAmount: 100_000,
        currentAmount: 0,
        targetDate: '2026-12-31',
      }),
    ).toThrow();

    expect(() =>
      validateSavingsGoalInput({
        name: 'Laptop',
        targetAmount: 0,
        currentAmount: 0,
        targetDate: '2026-12-31',
      }),
    ).toThrow();

    expect(() =>
      validateSavingsGoalInput({
        name: 'Laptop',
        targetAmount: 1_000_000,
        currentAmount: -100,
        targetDate: '2026-12-31',
      }),
    ).toThrow();

    expect(() =>
      validateSavingsGoalInput({
        name: 'Laptop',
        targetAmount: 1_000_000,
        currentAmount: 0,
        targetDate: '31-12-2026',
      }),
    ).toThrow();
  });

  it('computes progress percent, remaining amount, completion, and daysLeft accurately', () => {
    const goal: SavingsGoal = {
      id: 'sg-1',
      name: 'Dana Darurat',
      targetAmount: 4_000_000,
      currentAmount: 1_000_000,
      targetDate: '2026-04-25',
      createdAt: 1000,
    };

    expect(computeSavingsProgress(goal, '2026-04-15')).toEqual({
      goal,
      percent: 25,
      remaining: 3_000_000,
      isCompleted: false,
      daysLeft: 10,
    });

    const completed: SavingsGoal = { ...goal, currentAmount: 4_500_000 };
    expect(computeSavingsProgress(completed, '2026-04-30')).toEqual({
      goal: completed,
      percent: 100,
      remaining: 0,
      isCompleted: true,
      daysLeft: -5,
    });
  });
});
