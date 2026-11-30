import { getCycleMonthKey } from './date';
import type { Budget, Transaction } from './types';

export type BudgetStatus = 'normal' | 'warning' | 'exceeded';

export interface BudgetProgress {
  budget: Budget;
  spent: number;
  remaining: number;
  percent: number;
  status: BudgetStatus;
}

export function computeBudgetProgress(
  budget: Budget,
  transactions: Transaction[],
  cycleStartDay = 1,
): BudgetProgress {
  let spent = 0;

  for (const tx of transactions) {
    if (
      tx.type === 'expense' &&
      tx.categoryId === budget.categoryId &&
      getCycleMonthKey(tx.date, cycleStartDay) === budget.month
    ) {
      spent += tx.amount;
    }
  }

  const remaining = budget.limitAmount - spent;
  const percent =
    budget.limitAmount > 0 ? Math.floor((spent * 100) / budget.limitAmount) : 0;

  let status: BudgetStatus = 'normal';
  if (spent >= budget.limitAmount) {
    status = 'exceeded';
  } else if (spent * 100 >= budget.limitAmount * 80) {
    status = 'warning';
  }

  return {
    budget,
    spent,
    remaining,
    percent,
    status,
  };
}

export function computeTotalRemainingBudget(progressList: BudgetProgress[]): number {
  return progressList.reduce((sum, item) => sum + item.remaining, 0);
}
