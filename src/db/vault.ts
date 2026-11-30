import { PBKDF2_ITERATIONS } from '../domain/pin';
import {
  generateRecoveryPhrase,
  normalizeRecoveryPhrase,
  validateRecoveryPhrase,
} from '../domain/recoveryPhrase';
import type {
  Budget,
  Category,
  DebtRecord,
  RecurringRule,
  SavingsGoal,
  Transaction,
  TransactionBookmark,
  Wallet,
} from '../domain/types';
import {
  base64UrlToBytes,
  bytesToBase64Url,
  decryptVaultData,
  deriveVaultKey,
  deriveWrappingKey,
  encryptVaultData,
  generateMasterKey,
  unwrapMasterKey,
  wrapMasterKey,
} from '../domain/vaultCrypto';
import { type CatatkuDB, db } from './database';

export interface VaultData {
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring: RecurringRule[];
  savingsGoals: SavingsGoal[];
  bookmarks: TransactionBookmark[];
  debts: DebtRecord[];
}

interface VaultHeaderV2 {
  v: 2;
  iterations: number;
  pinSalt: string;
  pinWrappedKey: string;
  recoverySalt: string;
  recoveryWrappedKey: string;
}

interface ActiveVaultSession {
  key: CryptoKey;
  headerPrefix: string;
  v2Header: VaultHeaderV2 | null;
}

const activeSessions = new WeakMap<CatatkuDB, ActiveVaultSession>();

function randomSalt16(): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(16);
  const salt = new Uint8Array(buf);
  globalThis.crypto.getRandomValues(salt);
  return salt;
}

function toExactUint8(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(bytes.length);
  const out = new Uint8Array(buf);
  out.set(bytes);
  return out;
}

function encodeV2Header(header: VaultHeaderV2): string {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(header));
  return `v2.${bytesToBase64Url(jsonBytes)}`;
}

function parseV2Payload(payload: string): { header: VaultHeaderV2; cipher: string } | null {
  if (!payload.startsWith('v2.')) return null;
  const rest = payload.slice(3);
  const dotIdx = rest.indexOf('.');
  if (dotIdx <= 0) return null;
  try {
    const headerJson = new TextDecoder().decode(base64UrlToBytes(rest.slice(0, dotIdx)));
    const header = JSON.parse(headerJson) as Partial<VaultHeaderV2>;
    if (
      header.v === 2 &&
      typeof header.iterations === 'number' &&
      typeof header.pinSalt === 'string' &&
      typeof header.pinWrappedKey === 'string' &&
      typeof header.recoverySalt === 'string' &&
      typeof header.recoveryWrappedKey === 'string'
    ) {
      return { header: header as VaultHeaderV2, cipher: rest.slice(dotIdx + 1) };
    }
  } catch {
    return null;
  }
  return null;
}

function parseV1Header(header: string): {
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
  return { salt: toExactUint8(bytes.slice(5, 21)), iterations };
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

export async function hasRecoveryKeyConfigured(database: CatatkuDB = db): Promise<boolean> {
  const entry = await database.security.get('vault');
  return Boolean(entry && parseV2Payload(entry.payload));
}

export async function readPlaintextTables(database: CatatkuDB = db): Promise<VaultData> {
  const [wallets, categories, transactions, budgets, recurring, savingsGoals, bookmarks, debts] =
    await Promise.all([
      database.wallets.orderBy('createdAt').toArray(),
      database.categories.orderBy('createdAt').toArray(),
      database.transactions.toArray(),
      database.budgets.toArray(),
      database.recurring.orderBy('createdAt').toArray(),
      database.savingsGoals.orderBy('targetDate').toArray(),
      database.bookmarks.orderBy('createdAt').toArray(),
      database.debts.orderBy('createdAt').toArray(),
    ]);
  return { wallets, categories, transactions, budgets, recurring, savingsGoals, bookmarks, debts };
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
      database.bookmarks,
      database.debts,
    ],
    async () => {
      await Promise.all([
        database.wallets.clear(),
        database.categories.clear(),
        database.transactions.clear(),
        database.budgets.clear(),
        database.recurring.clear(),
        database.savingsGoals.clear(),
        database.bookmarks.clear(),
        database.debts.clear(),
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
      database.bookmarks,
      database.debts,
    ],
    async () => {
      await Promise.all([
        database.wallets.clear(),
        database.categories.clear(),
        database.transactions.clear(),
        database.budgets.clear(),
        database.recurring.clear(),
        database.savingsGoals.clear(),
        database.bookmarks.clear(),
        database.debts.clear(),
      ]);
      await Promise.all([
        database.wallets.bulkPut(data.wallets),
        database.categories.bulkPut(data.categories),
        database.transactions.bulkPut(data.transactions),
        database.budgets.bulkPut(data.budgets),
        database.recurring.bulkPut(data.recurring),
        database.savingsGoals.bulkPut(data.savingsGoals),
        database.bookmarks.bulkPut(data.bookmarks ?? []),
        database.debts.bulkPut(data.debts ?? []),
      ]);
    },
  );
}

export async function enableOrRotateVault(
  pin: string,
  database: CatatkuDB = db,
): Promise<{ recoveryPhrase: string | null }> {
  const existingSession = activeSessions.get(database);
  const pinSalt = randomSalt16();
  const pinKek = await deriveWrappingKey(pin, pinSalt, PBKDF2_ITERATIONS);

  if (existingSession?.v2Header) {
    const data = await readActiveVaultData(database);
    const pinWrappedKey = await wrapMasterKey(existingSession.key, pinKek);
    const nextHeader: VaultHeaderV2 = {
      ...existingSession.v2Header,
      iterations: PBKDF2_ITERATIONS,
      pinSalt: bytesToBase64Url(pinSalt),
      pinWrappedKey,
    };
    const headerPrefix = encodeV2Header(nextHeader);
    const cipher = await encryptVaultData(existingSession.key, data);

    await database.security.put({
      id: 'vault',
      payload: `${headerPrefix}.${cipher}`,
      updatedAt: Date.now(),
    });
    activeSessions.set(database, {
      key: existingSession.key,
      headerPrefix,
      v2Header: nextHeader,
    });
    return { recoveryPhrase: null };
  }

  const data = existingSession
    ? await readActiveVaultData(database)
    : await readPlaintextTables(database);

  const masterKey = await generateMasterKey();
  const recoveryPhrase = generateRecoveryPhrase();
  const recoverySalt = randomSalt16();
  const recoveryKek = await deriveWrappingKey(recoveryPhrase, recoverySalt, PBKDF2_ITERATIONS);

  const [pinWrappedKey, recoveryWrappedKey, cipher] = await Promise.all([
    wrapMasterKey(masterKey, pinKek),
    wrapMasterKey(masterKey, recoveryKek),
    encryptVaultData(masterKey, data),
  ]);

  const v2Header: VaultHeaderV2 = {
    v: 2,
    iterations: PBKDF2_ITERATIONS,
    pinSalt: bytesToBase64Url(pinSalt),
    pinWrappedKey,
    recoverySalt: bytesToBase64Url(recoverySalt),
    recoveryWrappedKey,
  };
  const headerPrefix = encodeV2Header(v2Header);

  await database.security.put({
    id: 'vault',
    payload: `${headerPrefix}.${cipher}`,
    updatedAt: Date.now(),
  });
  activeSessions.set(database, { key: masterKey, headerPrefix, v2Header });
  await clearPlaintextTables(database);
  return { recoveryPhrase };
}

export async function rotateVaultRecoveryPhrase(database: CatatkuDB = db): Promise<string> {
  const session = activeSessions.get(database);
  if (!session?.v2Header) {
    throw new Error('Brankas belum aktif atau belum dibuka');
  }
  const data = await readActiveVaultData(database);
  const recoveryPhrase = generateRecoveryPhrase();
  const recoverySalt = randomSalt16();
  const recoveryKek = await deriveWrappingKey(recoveryPhrase, recoverySalt, PBKDF2_ITERATIONS);
  const recoveryWrappedKey = await wrapMasterKey(session.key, recoveryKek);

  const nextHeader: VaultHeaderV2 = {
    ...session.v2Header,
    recoverySalt: bytesToBase64Url(recoverySalt),
    recoveryWrappedKey,
  };
  const headerPrefix = encodeV2Header(nextHeader);
  const cipher = await encryptVaultData(session.key, data);

  await database.security.put({
    id: 'vault',
    payload: `${headerPrefix}.${cipher}`,
    updatedAt: Date.now(),
  });
  activeSessions.set(database, { key: session.key, headerPrefix, v2Header: nextHeader });
  return recoveryPhrase;
}

export async function unlockVaultWithPin(
  pin: string,
  database: CatatkuDB = db,
): Promise<boolean> {
  const entry = await database.security.get('vault');
  if (!entry) return false;

  const v2 = parseV2Payload(entry.payload);
  if (v2) {
    try {
      const pinSalt = base64UrlToBytes(v2.header.pinSalt);
      const pinKek = await deriveWrappingKey(pin, pinSalt, v2.header.iterations);
      const masterKey = await unwrapMasterKey(v2.header.pinWrappedKey, pinKek);
      await decryptVaultData<VaultData>(masterKey, v2.cipher);
      activeSessions.set(database, {
        key: masterKey,
        headerPrefix: encodeV2Header(v2.header),
        v2Header: v2.header,
      });
      return true;
    } catch {
      return false;
    }
  }

  const dotIdx = entry.payload.indexOf('.');
  if (dotIdx <= 0) return false;
  const header = entry.payload.slice(0, dotIdx);
  const cipher = entry.payload.slice(dotIdx + 1);

  try {
    const { salt, iterations } = parseV1Header(header);
    const key = await deriveVaultKey(pin, salt, iterations);
    await decryptVaultData<VaultData>(key, cipher);
    activeSessions.set(database, { key, headerPrefix: header, v2Header: null });
    return true;
  } catch {
    return false;
  }
}

export async function recoverVaultWithPhrase(
  phrase: string,
  newPin: string,
  database: CatatkuDB = db,
): Promise<boolean> {
  if (!validateRecoveryPhrase(phrase)) return false;
  const entry = await database.security.get('vault');
  if (!entry) return false;
  const v2 = parseV2Payload(entry.payload);
  if (!v2) return false;

  try {
    const normalized = normalizeRecoveryPhrase(phrase);
    const recoverySalt = base64UrlToBytes(v2.header.recoverySalt);
    const recoveryKek = await deriveWrappingKey(normalized, recoverySalt, v2.header.iterations);
    const masterKey = await unwrapMasterKey(v2.header.recoveryWrappedKey, recoveryKek);
    const data = await decryptVaultData<VaultData>(masterKey, v2.cipher);

    const newPinSalt = randomSalt16();
    const newPinKek = await deriveWrappingKey(newPin, newPinSalt, PBKDF2_ITERATIONS);
    const newPinWrappedKey = await wrapMasterKey(masterKey, newPinKek);

    const nextHeader: VaultHeaderV2 = {
      ...v2.header,
      iterations: PBKDF2_ITERATIONS,
      pinSalt: bytesToBase64Url(newPinSalt),
      pinWrappedKey: newPinWrappedKey,
    };
    const headerPrefix = encodeV2Header(nextHeader);
    const cipher = await encryptVaultData(masterKey, data);

    await database.security.put({
      id: 'vault',
      payload: `${headerPrefix}.${cipher}`,
      updatedAt: Date.now(),
    });
    activeSessions.set(database, { key: masterKey, headerPrefix, v2Header: nextHeader });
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
  activeSessions.delete(database);
  await database.security.delete('vault');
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
  const v2 = parseV2Payload(entry.payload);
  const cipher = v2
    ? v2.cipher
    : (() => {
        const dotIdx = entry.payload.indexOf('.');
        return dotIdx > 0 ? entry.payload.slice(dotIdx + 1) : '';
      })();
  const decrypted = await decryptVaultData<Partial<VaultData>>(session.key, cipher);
  return {
    wallets: decrypted.wallets ?? [],
    categories: decrypted.categories ?? [],
    transactions: decrypted.transactions ?? [],
    budgets: decrypted.budgets ?? [],
    recurring: decrypted.recurring ?? [],
    savingsGoals: decrypted.savingsGoals ?? [],
    bookmarks: decrypted.bookmarks ?? [],
    debts: decrypted.debts ?? [],
  };
}

const vaultMutationQueue = new WeakMap<CatatkuDB, Promise<void>>();

export async function mutateActiveVaultData<T>(
  database: CatatkuDB,
  updater: (data: VaultData) => T | Promise<T>,
): Promise<T> {
  const prev = vaultMutationQueue.get(database) ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => next);
  vaultMutationQueue.set(database, chained);

  await prev;
  try {
    const session = activeSessions.get(database);
    if (!session) {
      throw new Error('Brankas belum dibuka');
    }
    const data = await readActiveVaultData(database);
    const result = await updater(data);
    const cipher = await encryptVaultData(session.key, data);
    await database.security.put({
      id: 'vault',
      payload: `${session.headerPrefix}.${cipher}`,
      updatedAt: Date.now(),
    });
    return result;
  } finally {
    release();
    if (vaultMutationQueue.get(database) === chained) {
      vaultMutationQueue.delete(database);
    }
  }
}
