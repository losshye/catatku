import { type NewTransactionInput, validateTransactionInput } from '../domain/transaction';
import type { Transaction } from '../domain/types';
import { type CatatkuDB, db } from './database';

const LAST_WALLET_KEY = 'catatku:lastWalletId';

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

export async function addTransaction(
  input: NewTransactionInput,
  database: CatatkuDB = db,
): Promise<Transaction> {
  const valid = validateTransactionInput(input);
  const tx: Transaction = {
    id: `tx-${crypto.randomUUID()}`,
    ...valid,
    createdAt: Date.now(),
  };

  await database.transactions.put(tx);
  setLastUsedWalletId(tx.walletId);
  return tx;
}

export async function updateTransaction(
  id: string,
  patch: NewTransactionInput,
  database: CatatkuDB = db,
): Promise<Transaction> {
  const existing = await database.transactions.get(id);
  if (!existing) {
    throw new Error('Transaksi tidak ditemukan.');
  }

  const valid = validateTransactionInput(patch);
  const updated: Transaction = {
    ...existing,
    ...valid,
  };

  await database.transactions.put(updated);
  setLastUsedWalletId(updated.walletId);
  return updated;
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
