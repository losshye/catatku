import { computeBudgetProgress } from '../domain/budget';
import { getCycleMonthKey } from '../domain/date';
import { assertValidRupiah } from '../domain/money';
import { type NewTransactionInput, validateTransactionInput } from '../domain/transaction';
import type { Budget, Category, Transaction } from '../domain/types';
import { type CatatkuDB, db } from './database';
import { getCycleStartDay } from './settings.repo';
import { getActiveVaultKey, mutateActiveVaultData } from './vault';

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

function computeBudgetAlertFromMemory(
  tx: Transaction,
  budgets: Budget[],
  categories: Category[],
  allTransactions: Transaction[],
): BudgetAlert | null {
  if (tx.type !== 'expense' || !tx.categoryId) {
    return null;
  }
  const cycleStartDay = getCycleStartDay();
  const txMonth = getCycleMonthKey(tx.date, cycleStartDay);
  const categoryIds = tx.splits?.length
    ? [...new Set(tx.splits.map((s) => s.categoryId))]
    : [tx.categoryId];

  let bestAlert: BudgetAlert | null = null;
  for (const catId of categoryIds) {
    const matchingBudget = budgets.find(
      (b) => b.categoryId === catId && b.month === txMonth,
    );
    if (!matchingBudget) continue;
    const progress = computeBudgetProgress(matchingBudget, allTransactions, cycleStartDay);
    if (progress.status === 'normal') continue;
    const category = categories.find((c) => c.id === catId);
    const candidate: BudgetAlert = {
      categoryName: category?.name ?? 'Kategori',
      percent: progress.percent,
      status: progress.status,
    };
    if (candidate.status === 'exceeded') return candidate;
    if (!bestAlert || candidate.percent > bestAlert.percent) {
      bestAlert = candidate;
    }
  }
  return bestAlert;
}

async function evaluateBudgetAlert(
  tx: Transaction,
  database: CatatkuDB,
): Promise<BudgetAlert | null> {
  if (tx.type !== 'expense' || !tx.categoryId) {
    return null;
  }

  const txMonth = getCycleMonthKey(tx.date, getCycleStartDay());
  const categoryIds = tx.splits?.length
    ? [...new Set(tx.splits.map((s) => s.categoryId))]
    : [tx.categoryId];

  const matchingBudgets = (
    await Promise.all(
      categoryIds.map((catId) =>
        database.budgets.where('[categoryId+month]').equals([catId, txMonth]).first(),
      ),
    )
  ).filter((b): b is Budget => Boolean(b));

  if (matchingBudgets.length === 0) {
    return null;
  }

  const [allTransactions, categories] = await Promise.all([
    database.transactions.toArray(),
    database.categories.toArray(),
  ]);
  return computeBudgetAlertFromMemory(tx, matchingBudgets, categories, allTransactions);
}

export function formatBudgetAlertMessage(alert: BudgetAlert): string {
  return alert.status === 'exceeded'
    ? `Peringatan: anggaran ${alert.categoryName} sudah mencapai ${alert.percent}% (melebihi batas).`
    : `Peringatan: anggaran ${alert.categoryName} sudah terpakai ${alert.percent}%.`;
}

export interface AddTransactionInput extends NewTransactionInput {
  adminFee?: number;
}

export async function addTransaction(
  input: AddTransactionInput,
  database: CatatkuDB = db,
): Promise<TransactionWriteResult> {
  const valid = validateTransactionInput(input);
  const feeAmount =
    input.type === 'transfer' && input.adminFee !== undefined && input.adminFee > 0
      ? assertValidRupiah(input.adminFee, { allowZero: false })
      : 0;

  const now = Date.now();
  const tx: Transaction = {
    id: `tx-${crypto.randomUUID()}`,
    ...valid,
    createdAt: now,
  };

  const makeFeeTx = (hasTagihan: boolean, hasLainnya: boolean): Transaction => ({
    id: `tx-${crypto.randomUUID()}`,
    type: 'expense',
    amount: feeAmount,
    categoryId: hasTagihan ? 'cat-tagihan' : hasLainnya ? 'cat-lainnya' : null,
    walletId: valid.walletId,
    toWalletId: null,
    date: valid.date,
    note: 'Biaya admin transfer',
    createdAt: now + 1,
  });

  if (getActiveVaultKey(database)) {
    const budgetAlert = await mutateActiveVaultData(database, (data) => {
      data.transactions.push(tx);
      if (feeAmount > 0) {
        const hasTagihan = data.categories.some((c) => c.id === 'cat-tagihan');
        const hasLainnya = data.categories.some((c) => c.id === 'cat-lainnya');
        const feeTx = makeFeeTx(hasTagihan, hasLainnya);
        data.transactions.push(feeTx);
        return computeBudgetAlertFromMemory(feeTx, data.budgets, data.categories, data.transactions);
      }
      return computeBudgetAlertFromMemory(tx, data.budgets, data.categories, data.transactions);
    });
    setLastUsedWalletId(tx.walletId);
    return { transaction: tx, budgetAlert };
  }

  const budgetAlert = await database.transaction(
    'rw',
    database.transactions,
    database.budgets,
    database.categories,
    async () => {
      await database.transactions.put(tx);
      if (feeAmount > 0) {
        const [tagihan, lainnya] = await Promise.all([
          database.categories.get('cat-tagihan'),
          database.categories.get('cat-lainnya'),
        ]);
        const feeTx = makeFeeTx(Boolean(tagihan), Boolean(lainnya));
        await database.transactions.put(feeTx);
        return evaluateBudgetAlert(feeTx, database);
      }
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

  if (getActiveVaultKey(database)) {
    const result = await mutateActiveVaultData(database, (data) => {
      const idx = data.transactions.findIndex((t) => t.id === id);
      if (idx === -1) throw new Error('Transaksi tidak ditemukan.');
      const updated: Transaction = { ...data.transactions[idx], ...valid, splits: valid.splits };
      data.transactions[idx] = updated;
      const budgetAlert = computeBudgetAlertFromMemory(
        updated,
        data.budgets,
        data.categories,
        data.transactions,
      );
      return { transaction: updated, budgetAlert };
    });
    setLastUsedWalletId(result.transaction.walletId);
    return result;
  }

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
        splits: valid.splits,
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
  if (getActiveVaultKey(database)) {
    return mutateActiveVaultData(database, (data) => {
      const idx = data.transactions.findIndex((t) => t.id === id);
      if (idx === -1) return undefined;
      const [removed] = data.transactions.splice(idx, 1);
      return removed;
    });
  }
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
    splits: tx.splits,
  });

  const restored: Transaction = {
    id: tx.id,
    createdAt: tx.createdAt,
    ...valid,
  };

  if (getActiveVaultKey(database)) {
    return mutateActiveVaultData(database, (data) => {
      const idx = data.transactions.findIndex((t) => t.id === restored.id);
      if (idx !== -1) {
        data.transactions[idx] = restored;
      } else {
        data.transactions.push(restored);
      }
      return restored;
    });
  }

  await database.transactions.put(restored);
  return restored;
}
