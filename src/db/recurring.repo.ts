import {
  advanceNextDate,
  type RecurringInput,
  validateRecurringInput,
} from '../domain/recurring';
import type { RecurringRule, Transaction } from '../domain/types';
import { type CatatkuDB, db } from './database';
import { addTransaction, type BudgetAlert } from './transactions.repo';
import { getActiveVaultKey, mutateActiveVaultData, readActiveVaultData } from './vault';

export async function createRecurringRule(
  input: RecurringInput,
  database: CatatkuDB = db,
): Promise<RecurringRule> {
  const valid = validateRecurringInput(input);
  const rule: RecurringRule = {
    id: `rec-${crypto.randomUUID()}`,
    title: valid.title,
    type: valid.type,
    amount: valid.amount,
    categoryId: valid.categoryId,
    walletId: valid.walletId,
    frequency: valid.frequency,
    nextDate: valid.nextDate,
    note: valid.note,
    isActive: true,
    createdAt: Date.now(),
  };

  if (getActiveVaultKey(database)) {
    return mutateActiveVaultData(database, (data) => {
      data.recurring.push(rule);
      return rule;
    });
  }

  await database.recurring.add(rule);
  return rule;
}

export async function deleteRecurringRule(
  id: string,
  database: CatatkuDB = db,
): Promise<void> {
  if (getActiveVaultKey(database)) {
    await mutateActiveVaultData(database, (data) => {
      data.recurring = data.recurring.filter((r) => r.id !== id);
    });
    return;
  }
  await database.recurring.delete(id);
}

export interface RecordRecurringResult {
  transaction: Transaction;
  rule: RecurringRule;
  budgetAlert: BudgetAlert | null;
}

export async function recordDueRecurringRule(
  ruleId: string,
  recordDate: string,
  database: CatatkuDB = db,
): Promise<RecordRecurringResult> {
  const rule = getActiveVaultKey(database)
    ? (await readActiveVaultData(database)).recurring.find((r) => r.id === ruleId)
    : await database.recurring.get(ruleId);
  if (!rule) {
    throw new Error('Aturan transaksi berulang tidak ditemukan');
  }

  const { transaction, budgetAlert } = await addTransaction(
    {
      type: rule.type,
      amount: rule.amount,
      categoryId: rule.categoryId,
      walletId: rule.walletId,
      toWalletId: null,
      date: recordDate,
      note: rule.note || rule.title,
    },
    database,
  );

  const nextDate = advanceNextDate(rule.nextDate, rule.frequency);
  const updatedRule: RecurringRule = { ...rule, nextDate };

  if (getActiveVaultKey(database)) {
    await mutateActiveVaultData(database, (data) => {
      const idx = data.recurring.findIndex((r) => r.id === ruleId);
      if (idx !== -1) data.recurring[idx] = updatedRule;
    });
  } else {
    await database.recurring.put(updatedRule);
  }

  return { transaction, rule: updatedRule, budgetAlert };
}
