import { validateTransactionInput } from '../domain/transaction';
import type { TransactionBookmark, TransactionType } from '../domain/types';
import { type CatatkuDB, db } from './database';
import { getActiveVaultKey, mutateActiveVaultData } from './vault';

export interface CreateBookmarkInput {
  label: string;
  type: TransactionType;
  amount: number;
  categoryId: string | null;
  walletId: string;
  toWalletId: string | null;
  note?: string;
}

export async function createBookmark(
  input: CreateBookmarkInput,
  database: CatatkuDB = db,
): Promise<TransactionBookmark> {
  const label = input.label.trim();
  if (!label || label.length > 40) {
    throw new Error('Nama bookmark harus 1–40 karakter.');
  }

  const valid = validateTransactionInput({
    type: input.type,
    amount: input.amount,
    categoryId: input.categoryId,
    walletId: input.walletId,
    toWalletId: input.toWalletId,
    date: '2026-01-01',
    note: input.note ?? '',
  });

  const bookmark: TransactionBookmark = {
    id: `bm-${crypto.randomUUID()}`,
    label,
    type: valid.type,
    amount: valid.amount,
    categoryId: valid.categoryId,
    walletId: valid.walletId,
    toWalletId: valid.toWalletId,
    note: valid.note,
    createdAt: Date.now(),
  };

  if (getActiveVaultKey(database)) {
    return mutateActiveVaultData(database, (data) => {
      data.bookmarks.push(bookmark);
      return bookmark;
    });
  }

  await database.bookmarks.add(bookmark);
  return bookmark;
}

export async function deleteBookmark(
  id: string,
  database: CatatkuDB = db,
): Promise<void> {
  if (getActiveVaultKey(database)) {
    await mutateActiveVaultData(database, (data) => {
      data.bookmarks = data.bookmarks.filter((b) => b.id !== id);
    });
    return;
  }
  await database.bookmarks.delete(id);
}
