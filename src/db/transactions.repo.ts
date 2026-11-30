import { computeBudgetProgress } from '../domain/budget';
import { toMonthKey } from '../domain/date';
import { type NewTransactionInput, validateTransactionInput } from '../domain/transaction';
import type { Transaction } from '../domain/types';
import { type CatatkuDB, db } from './database';

const LAST_WALLET_KEY = 'catatku:lastWalletId';

export interface BudgetAlert {
  categoryName: string;
  percent: number;
  status: 'warning' | 'exceeded';
}

export interface TransactionWriteResult {
  transaction: Transaction;
  budgetAlert: BudgetAlert | null;
}

export function getLastUsedWalletId(): string | null {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function') {
      return window.localStorage.getItem(LAST_WALLET_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

export function setLastUsedWalletId(walletId: string): void {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
      window.localStorage.setItem(LAST_WALLET_KEY, walletId);
    }
  } catch {
    // Ignore storage access errors
  }
}

async function evaluateBudgetAlert(
  tx: Transaction,
  database: CatatkuDB,
): Promise<BudgetAlert | null> {
  if (tx.type !== 'expense' || !tx.categoryId) {
    return null;
  }

  const txMonth = toMonthKey(tx.date);
  const matchingBudget = await database.budgets
    .where('[categoryId+month]')
    .equals([tx.categoryId, txMonth])
    .first();

  if (!matchingBudget) {
    return null;
  }

  const allTransactions = await database.transactions.toArray();
  const progress = computeBudgetProgress(matchingBudget, allTransactions);
  if (progress.status === 'normal') {
    return null;
  }

  const category = await database.categories.get(tx.categoryId);
  return {
    categoryName: category?.name ?? 'Kategori',
    percent: progress.percent,
    status: progress.status,
  };
}

export function formatBudgetAlertMessage(alert: BudgetAlert): string {
  return alert.status === 'exceeded'
    ? `Peringatan: anggaran ${alert.categoryName} sudah mencapai ${alert.percent}% (melebihi batas).`
    : `Peringatan: anggaran ${alert.categoryName} sudah terpakai ${alert.percent}%.`;
}

export async function addTransaction(
  input: NewTransactionInput,
  database: CatatkuDB = db,
): Promise<TransactionWriteResult> {
  const valid = validateTransactionInput(input);
  const tx: Transaction = {
    id: `tx-${crypto.randomUUID()}`,
    ...valid,
    createdAt: Date.now(),
  };

  const budgetAlert = await database.transaction(
    'rw',
    database.transactions,
    database.budgets,
    database.categories,
    async () => {
      await database.transactions.put(tx);
      return evaluateBudgetAlert(tx, database);
    },
  );

  setLastUsedWalletId(tx.walletId);
  return { transaction: tx, budgetAlert };
}

export async function updateTransaction(
  id: string,
  patch: NewTransactionInput,
  database: CatatkuDB = db,
): Promise<TransactionWriteResult> {
  const valid = validateTransactionInput(patch);

  const result = await database.transaction(
    'rw',
    database.transactions,
    database.budgets,
    database.categories,
    async () => {
      const existing = await database.transactions.get(id);
      if (!existing) {
        throw new Error('Transaksi tidak ditemukan.');
      }

      const updated: Transaction = {
        ...existing,
        ...valid,
      };
      await database.transactions.put(updated);
      const budgetAlert = await evaluateBudgetAlert(updated, database);
      return { transaction: updated, budgetAlert };
    },
  );

  setLastUsedWalletId(result.transaction.walletId);
  return result;
}

export async function deleteTransaction(
  id: string,
  database: CatatkuDB = db,
): Promise<Transaction | undefined> {
  const existing = await database.transactions.get(id);
  if (!existing) return undefined;
  await database.transactions.delete(id);
  return existing;
}

export async function restoreTransaction(
  tx: Transaction,
  database: CatatkuDB = db,
): Promise<Transaction> {
  const valid = validateTransactionInput({
    type: tx.type,
    amount: tx.amount,
    categoryId: tx.categoryId,
    walletId: tx.walletId,
    toWalletId: tx.toWalletId,
    date: tx.date,
    note: tx.note,
  });

  const restored: Transaction = {
    id: tx.id,
    createdAt: tx.createdAt,
    ...valid,
  };

  await database.transactions.put(restored);
  return restored;
}
