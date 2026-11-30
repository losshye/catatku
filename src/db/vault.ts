import { PBKDF2_ITERATIONS } from '../domain/pin';
import type {
  Budget,
  Category,
  RecurringRule,
  SavingsGoal,
  Transaction,
  Wallet,
} from '../domain/types';
import {
  base64UrlToBytes,
  bytesToBase64Url,
  decryptVaultData,
  deriveVaultKey,
  encryptVaultData,
} from '../domain/vaultCrypto';
import { type CatatkuDB, db } from './database';

export interface VaultData {
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring: RecurringRule[];
  savingsGoals: SavingsGoal[];
}

interface ActiveVaultSession {
  key: CryptoKey;
  header: string;
}

const activeSessions = new WeakMap<CatatkuDB, ActiveVaultSession>();

function buildVaultHeader(salt: Uint8Array<ArrayBuffer>, iterations: number): string {
  const header = new Uint8Array(5 + salt.length);
  header[0] = 1;
  new DataView(header.buffer).setUint32(1, iterations, false);
  header.set(salt, 5);
  return bytesToBase64Url(header);
}

function parseVaultHeader(header: string): {
  salt: Uint8Array<ArrayBuffer>;
  iterations: number;
} {
  const bytes = base64UrlToBytes(header);
  if (bytes.length !== 21 || bytes[0] !== 1) {
    throw new Error('Header brankas tidak valid');
  }
  const iterations = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(
    1,
    false,
  );
  const saltSlice = bytes.slice(5, 21);
  const saltBuffer = new ArrayBuffer(saltSlice.length);
  const salt = new Uint8Array(saltBuffer);
  salt.set(saltSlice);
  return { salt, iterations };
}

export function getActiveVaultKey(database: CatatkuDB = db): CryptoKey | null {
  return activeSessions.get(database)?.key ?? null;
}

export function clearActiveVaultKey(database: CatatkuDB = db): void {
  activeSessions.delete(database);
}

export async function hasEncryptedVault(database: CatatkuDB = db): Promise<boolean> {
  return Boolean(await database.security.get('vault'));
}

export async function readPlaintextTables(database: CatatkuDB = db): Promise<VaultData> {
  const [wallets, categories, transactions, budgets, recurring, savingsGoals] = await Promise.all([
    database.wallets.orderBy('createdAt').toArray(),
    database.categories.orderBy('createdAt').toArray(),
    database.transactions.toArray(),
    database.budgets.toArray(),
    database.recurring.orderBy('createdAt').toArray(),
    database.savingsGoals.orderBy('targetDate').toArray(),
  ]);
  return { wallets, categories, transactions, budgets, recurring, savingsGoals };
}

export async function clearPlaintextTables(database: CatatkuDB = db): Promise<void> {
  await database.transaction(
    'rw',
    [
      database.wallets,
      database.categories,
      database.transactions,
      database.budgets,
      database.recurring,
      database.savingsGoals,
    ],
    async () => {
      await Promise.all([
        database.wallets.clear(),
        database.categories.clear(),
        database.transactions.clear(),
        database.budgets.clear(),
        database.recurring.clear(),
        database.savingsGoals.clear(),
      ]);
    },
  );
}

async function restorePlaintextTables(data: VaultData, database: CatatkuDB = db): Promise<void> {
  await database.transaction(
    'rw',
    [
      database.wallets,
      database.categories,
      database.transactions,
      database.budgets,
      database.recurring,
      database.savingsGoals,
    ],
    async () => {
      await Promise.all([
        database.wallets.clear(),
        database.categories.clear(),
        database.transactions.clear(),
        database.budgets.clear(),
        database.recurring.clear(),
        database.savingsGoals.clear(),
      ]);
      await Promise.all([
        database.wallets.bulkPut(data.wallets),
        database.categories.bulkPut(data.categories),
        database.transactions.bulkPut(data.transactions),
        database.budgets.bulkPut(data.budgets),
        database.recurring.bulkPut(data.recurring),
        database.savingsGoals.bulkPut(data.savingsGoals),
      ]);
    },
  );
}

export async function enableOrRotateVault(
  pin: string,
  database: CatatkuDB = db,
): Promise<void> {
  const existingSession = activeSessions.get(database);
  const data = existingSession
    ? await readActiveVaultData(database)
    : await readPlaintextTables(database);

  const saltBuffer = new ArrayBuffer(16);
  const salt = new Uint8Array(saltBuffer);
  globalThis.crypto.getRandomValues(salt);

  const key = await deriveVaultKey(pin, salt, PBKDF2_ITERATIONS);
  const header = buildVaultHeader(salt, PBKDF2_ITERATIONS);
  const cipher = await encryptVaultData(key, data);

  await database.security.put({
    id: 'vault',
    payload: `${header}.${cipher}`,
    updatedAt: Date.now(),
  });
  activeSessions.set(database, { key, header });
  await clearPlaintextTables(database);
}

export async function unlockVaultWithPin(
  pin: string,
  database: CatatkuDB = db,
): Promise<boolean> {
  const entry = await database.security.get('vault');
  if (!entry) return false;

  const dotIdx = entry.payload.indexOf('.');
  if (dotIdx <= 0) return false;
  const header = entry.payload.slice(0, dotIdx);
  const cipher = entry.payload.slice(dotIdx + 1);

  try {
    const { salt, iterations } = parseVaultHeader(header);
    const key = await deriveVaultKey(pin, salt, iterations);
    await decryptVaultData<VaultData>(key, cipher);
    activeSessions.set(database, { key, header });
    return true;
  } catch {
    return false;
  }
}

export async function disableVaultEncryption(database: CatatkuDB = db): Promise<void> {
  const session = activeSessions.get(database);
  if (session) {
    const data = await readActiveVaultData(database);
    await restorePlaintextTables(data, database);
  }
  await database.security.delete('vault');
  activeSessions.delete(database);
}

export async function readActiveVaultData(database: CatatkuDB = db): Promise<VaultData> {
  const session = activeSessions.get(database);
  if (!session) {
    throw new Error('Brankas belum dibuka');
  }
  const entry = await database.security.get('vault');
  if (!entry) {
    throw new Error('Data brankas terenkripsi tidak ditemukan');
  }
  const dotIdx = entry.payload.indexOf('.');
  const cipher = dotIdx > 0 ? entry.payload.slice(dotIdx + 1) : '';
  return decryptVaultData<VaultData>(session.key, cipher);
}

export async function mutateActiveVaultData<T>(
  database: CatatkuDB,
  updater: (data: VaultData) => T | Promise<T>,
): Promise<T> {
  const session = activeSessions.get(database);
  if (!session) {
    throw new Error('Brankas belum dibuka');
  }
  const data = await readActiveVaultData(database);
  const result = await updater(data);
  const cipher = await encryptVaultData(session.key, data);
  await database.security.put({
    id: 'vault',
    payload: `${session.header}.${cipher}`,
    updatedAt: Date.now(),
  });
  return result;
}
