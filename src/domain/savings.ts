import { assertValidRupiah } from './money';
import type { SavingsGoal } from './types';

const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface SavingsGoalInput {
  name: string;
  targetAmount: number;
  currentAmount?: number;
  targetDate: string;
}

export interface SavingsProgress {
  goal: SavingsGoal;
  percent: number;
  remaining: number;
  isCompleted: boolean;
  daysLeft: number;
}

function toUtcDayNumber(dateStr: string): number {
  const match = DATE_REGEX.exec(dateStr);
  if (!match) {
    throw new Error(`Format tanggal tidak valid: ${dateStr}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

export function validateSavingsGoalInput(
  input: SavingsGoalInput,
): Required<SavingsGoalInput> {
  const name = input.name.trim();
  if (name.length === 0 || name.length > 60) {
    throw new Error('Nama tujuan tabungan harus 1–60 karakter');
  }
  const targetAmount = assertValidRupiah(input.targetAmount, { allowZero: false });
  const currentAmount = assertValidRupiah(input.currentAmount ?? 0, { allowZero: true });
  toUtcDayNumber(input.targetDate);

  return {
    name,
    targetAmount,
    currentAmount,
    targetDate: input.targetDate,
  };
}

export function computeSavingsProgress(goal: SavingsGoal, today: string): SavingsProgress {
  const percent = Math.min(100, Math.floor((goal.currentAmount * 100) / goal.targetAmount));
  const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
  const isCompleted = goal.currentAmount >= goal.targetAmount;
  const daysLeft = toUtcDayNumber(goal.targetDate) - toUtcDayNumber(today);

  return {
    goal,
    percent,
    remaining,
    isCompleted,
    daysLeft,
  };
}
