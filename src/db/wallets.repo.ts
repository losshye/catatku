import { assertValidRupiah } from '../domain/money';
import type { Wallet, WalletType } from '../domain/types';
import { type CatatkuDB, db } from './database';

export interface CreateWalletInput {
  name: string;
  type: WalletType;
  initialBalance: number;
}

export interface UpdateWalletPatch {
  name?: string;
  type?: WalletType;
  initialBalance?: number;
}

export async function listWallets(database: CatatkuDB = db): Promise<Wallet[]> {
  return database.wallets.orderBy('createdAt').toArray();
}

export async function createWallet(
  input: CreateWalletInput,
  database: CatatkuDB = db,
): Promise<Wallet> {
  const name = input.name.trim();
  if (!name) {
    throw new Error('Nama dompet tidak boleh kosong.');
  }
  const initialBalance = assertValidRupiah(input.initialBalance, { allowZero: true });

  const wallet: Wallet = {
    id: `wallet-${crypto.randomUUID()}`,
    name,
    type: input.type,
    initialBalance,
    createdAt: Date.now(),
  };

  await database.wallets.put(wallet);
  return wallet;
}

export async function updateWallet(
  id: string,
  patch: UpdateWalletPatch,
  database: CatatkuDB = db,
): Promise<Wallet> {
  const existing = await database.wallets.get(id);
  if (!existing) {
    throw new Error('Dompet tidak ditemukan.');
  }

  const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
  if (!nextName) {
    throw new Error('Nama dompet tidak boleh kosong.');
  }

  const nextInitial =
    patch.initialBalance !== undefined
      ? assertValidRupiah(patch.initialBalance, { allowZero: true })
      : existing.initialBalance;

  const updated: Wallet = {
    ...existing,
    name: nextName,
    type: patch.type ?? existing.type,
    initialBalance: nextInitial,
  };

  await database.wallets.put(updated);
  return updated;
}
