import { hashPin, type PinRecord } from '../domain/pin';
import { type CatatkuDB, db, seedInitialData } from './database';

const LEGACY_PIN_STORAGE_KEY = 'catatku:pin:v1';
const LEGACY_BIOMETRIC_STORAGE_KEY = 'catatku:biometric:v1';

function getSafeStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    if (typeof window.localStorage?.getItem === 'function') {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(value: string): Uint8Array {
  const padded = value
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(value.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function encodePinPayload(record: PinRecord): string {
  const salt = hexToBytes(record.saltHex);
  const hash = hexToBytes(record.hashHex);
  const packed = new Uint8Array(5 + salt.length + hash.length);
  const view = new DataView(packed.buffer);
  packed[0] = 1;
  view.setUint32(1, record.iterations, false);
  packed.set(salt, 5);
  packed.set(hash, 5 + salt.length);
  return bytesToBase64Url(packed);
}

function decodePinPayload(payload: string, updatedAt: number): PinRecord | null {
  try {
    const bytes = base64UrlToBytes(payload);
    if (bytes.length !== 53 || bytes[0] !== 1) return null;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const iterations = view.getUint32(1, false);
    const saltHex = bytesToHex(bytes.slice(5, 21));
    const hashHex = bytesToHex(bytes.slice(21, 53));
    return {
      algorithm: 'PBKDF2-SHA256',
      iterations,
      saltHex,
      hashHex,
      updatedAt,
    };
  } catch {
    return null;
  }
}

export async function loadPinRecord(database: CatatkuDB = db): Promise<PinRecord | null> {
  const entry = await database.security.get('pin');
  if (entry) {
    return decodePinPayload(entry.payload, entry.updatedAt);
  }

  const storage = getSafeStorage();
  const legacyRaw = storage?.getItem(LEGACY_PIN_STORAGE_KEY);
  if (!legacyRaw) return null;

  try {
    const parsed = JSON.parse(legacyRaw) as Partial<PinRecord>;
    if (
      parsed.algorithm === 'PBKDF2-SHA256' &&
      typeof parsed.iterations === 'number' &&
      typeof parsed.saltHex === 'string' &&
      typeof parsed.hashHex === 'string' &&
      typeof parsed.updatedAt === 'number'
    ) {
      const record = parsed as PinRecord;
      await database.security.put({
        id: 'pin',
        payload: encodePinPayload(record),
        updatedAt: record.updatedAt,
      });
      storage?.removeItem(LEGACY_PIN_STORAGE_KEY);
      return record;
    }
  } catch {
    storage?.removeItem(LEGACY_PIN_STORAGE_KEY);
  }
  return null;
}

export async function savePin(pin: string, database: CatatkuDB = db): Promise<PinRecord> {
  const record = await hashPin(pin);
  await database.security.put({
    id: 'pin',
    payload: encodePinPayload(record),
    updatedAt: record.updatedAt,
  });
  getSafeStorage()?.removeItem(LEGACY_PIN_STORAGE_KEY);
  return record;
}

export async function removePin(database: CatatkuDB = db): Promise<void> {
  await database.security.bulkDelete(['pin', 'biometric']);
  const storage = getSafeStorage();
  storage?.removeItem(LEGACY_PIN_STORAGE_KEY);
  storage?.removeItem(LEGACY_BIOMETRIC_STORAGE_KEY);
}

export async function loadBiometricCredentialId(
  database: CatatkuDB = db,
): Promise<string | null> {
  const entry = await database.security.get('biometric');
  if (entry && entry.payload.trim().length > 0) {
    return entry.payload;
  }

  const storage = getSafeStorage();
  const legacyValue = storage?.getItem(LEGACY_BIOMETRIC_STORAGE_KEY);
  if (legacyValue && legacyValue.trim().length > 0) {
    await database.security.put({
      id: 'biometric',
      payload: legacyValue,
      updatedAt: Date.now(),
    });
    storage?.removeItem(LEGACY_BIOMETRIC_STORAGE_KEY);
    return legacyValue;
  }
  return null;
}

export async function saveBiometricCredentialId(
  credentialId: string,
  database: CatatkuDB = db,
): Promise<void> {
  await database.security.put({
    id: 'biometric',
    payload: credentialId,
    updatedAt: Date.now(),
  });
  getSafeStorage()?.removeItem(LEGACY_BIOMETRIC_STORAGE_KEY);
}

export async function removeBiometricCredentialId(database: CatatkuDB = db): Promise<void> {
  await database.security.delete('biometric');
  getSafeStorage()?.removeItem(LEGACY_BIOMETRIC_STORAGE_KEY);
}

export async function resetAllLocalData(database: CatatkuDB = db): Promise<void> {
  await database.transaction(
    'rw',
    [
      database.wallets,
      database.categories,
      database.transactions,
      database.budgets,
      database.recurring,
      database.savingsGoals,
      database.security,
    ],
    async () => {
      await Promise.all([
        database.wallets.clear(),
        database.categories.clear(),
        database.transactions.clear(),
        database.budgets.clear(),
        database.recurring.clear(),
        database.savingsGoals.clear(),
        database.security.clear(),
      ]);
    },
  );
  const storage = getSafeStorage();
  storage?.removeItem(LEGACY_PIN_STORAGE_KEY);
  storage?.removeItem(LEGACY_BIOMETRIC_STORAGE_KEY);
  await seedInitialData(database);
}
