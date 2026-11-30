import { assertValidRupiah } from '../domain/money';
import { type SavingsGoalInput, validateSavingsGoalInput } from '../domain/savings';
import type { SavingsGoal } from '../domain/types';
import { type CatatkuDB, db } from './database';
import { getActiveVaultKey, mutateActiveVaultData } from './vault';

export async function createSavingsGoal(
  input: SavingsGoalInput,
  database: CatatkuDB = db,
): Promise<SavingsGoal> {
  const valid = validateSavingsGoalInput(input);
  const goal: SavingsGoal = {
    id: `sg-${crypto.randomUUID()}`,
    name: valid.name,
    targetAmount: valid.targetAmount,
    currentAmount: valid.currentAmount,
    targetDate: valid.targetDate,
    createdAt: Date.now(),
  };

  if (getActiveVaultKey(database)) {
    return mutateActiveVaultData(database, (data) => {
      data.savingsGoals.push(goal);
      return goal;
    });
  }

  await database.savingsGoals.add(goal);
  return goal;
}

export async function contributeSavingsGoal(
  goalId: string,
  deltaAmount: number,
  database: CatatkuDB = db,
): Promise<SavingsGoal> {
  if (!Number.isSafeInteger(deltaAmount) || deltaAmount === 0) {
    throw new Error('Nominal perubahan tabungan harus bilangan bulat selain 0');
  }
  assertValidRupiah(Math.abs(deltaAmount), { allowZero: false });

  if (getActiveVaultKey(database)) {
    return mutateActiveVaultData(database, (data) => {
      const idx = data.savingsGoals.findIndex((g) => g.id === goalId);
      if (idx === -1) throw new Error('Tujuan tabungan tidak ditemukan');
      const existing = data.savingsGoals[idx];
      const updated: SavingsGoal = {
        ...existing,
        currentAmount: Math.max(0, existing.currentAmount + deltaAmount),
      };
      data.savingsGoals[idx] = updated;
      return updated;
    });
  }

  const existing = await database.savingsGoals.get(goalId);
  if (!existing) {
    throw new Error('Tujuan tabungan tidak ditemukan');
  }

  const nextAmount = Math.max(0, existing.currentAmount + deltaAmount);
  const updated: SavingsGoal = { ...existing, currentAmount: nextAmount };
  await database.savingsGoals.put(updated);
  return updated;
}

export async function deleteSavingsGoal(
  goalId: string,
  database: CatatkuDB = db,
): Promise<void> {
  if (getActiveVaultKey(database)) {
    await mutateActiveVaultData(database, (data) => {
      data.savingsGoals = data.savingsGoals.filter((g) => g.id !== goalId);
    });
    return;
  }
  await database.savingsGoals.delete(goalId);
}
