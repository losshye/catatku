import { hashPin, type PinRecord, verifyPin } from '../domain/pin';
import { type CatatkuDB, db, seedInitialData } from './database';
import {
  clearActiveVaultKey,
  clearPlaintextTables,
  disableVaultEncryption,
  enableOrRotateVault,
  hasEncryptedVault,
  recoverVaultWithPhrase,
  rotateVaultRecoveryPhrase,
  unlockVaultWithPin,
} from './vault';

const LEGACY_PIN_STORAGE_KEY = 'catatku:pin:v1';
const LEGACY_BIOMETRIC_STORAGE_KEY = 'catatku:biometric:v1';
const CYCLE_START_DAY_STORAGE_KEY = 'catatku:cycle-start-day:v1';
const LAST_WALLET_STORAGE_KEY = 'catatku:last-wallet:v1';
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 30_000;
const MAX_LOCKOUT_EXPONENT = 5;

export interface LockoutState {
  failedAttempts: number;
  lockUntil: number;
}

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

export interface SavePinResult {
  record: PinRecord;
  recoveryPhrase: string | null;
}

export async function savePin(pin: string, database: CatatkuDB = db): Promise<SavePinResult> {
  const record = await hashPin(pin);
  const { recoveryPhrase } = await enableOrRotateVault(pin, database);
  await database.security.put({
    id: 'pin',
    payload: encodePinPayload(record),
    updatedAt: record.updatedAt,
  });
  await database.security.delete('lockout');
  getSafeStorage()?.removeItem(LEGACY_PIN_STORAGE_KEY);
  return { record, recoveryPhrase };
}

export async function generateNewRecoveryPhrase(database: CatatkuDB = db): Promise<string> {
  return rotateVaultRecoveryPhrase(database);
}

export async function recoverPinWithPhrase(
  phrase: string,
  newPin: string,
  database: CatatkuDB = db,
): Promise<PinRecord | null> {
  const recovered = await recoverVaultWithPhrase(phrase, newPin, database);
  if (!recovered) return null;

  const record = await hashPin(newPin);
  await database.security.put({
    id: 'pin',
    payload: encodePinPayload(record),
    updatedAt: record.updatedAt,
  });
  await database.security.delete('lockout');
  return record;
}

export async function verifyAndUnlockWithPin(
  pin: string,
  record: PinRecord | null,
  database: CatatkuDB = db,
): Promise<boolean> {
  const lockout = await loadPinLockout(database);
  if (lockout.lockUntil > Date.now()) {
    return false;
  }

  const vaultExists = await hasEncryptedVault(database);

  if (record) {
    const ok = await verifyPin(pin, record);
    if (!ok) return false;
    if (vaultExists) {
      const unlocked = await unlockVaultWithPin(pin, database);
      if (!unlocked) return false;
    } else {
      await enableOrRotateVault(pin, database);
    }
    await resetPinLockout(database);
    return true;
  }

  if (vaultExists) {
    const unlocked = await unlockVaultWithPin(pin, database);
    if (unlocked) {
      await resetPinLockout(database);
    }
    return unlocked;
  }

  return false;
}

export async function removePin(database: CatatkuDB = db): Promise<void> {
  await disableVaultEncryption(database);
  await database.security.bulkDelete(['pin', 'biometric', 'lockout']);
  const storage = getSafeStorage();
  storage?.removeItem(LEGACY_PIN_STORAGE_KEY);
  storage?.removeItem(LEGACY_BIOMETRIC_STORAGE_KEY);
}

export async function loadPinLockout(database: CatatkuDB = db): Promise<LockoutState> {
  const entry = await database.security.get('lockout');
  if (!entry) return { failedAttempts: 0, lockUntil: 0 };
  try {
    const parsed = JSON.parse(entry.payload) as Partial<LockoutState>;
    return {
      failedAttempts: typeof parsed.failedAttempts === 'number' ? parsed.failedAttempts : 0,
      lockUntil: typeof parsed.lockUntil === 'number' ? parsed.lockUntil : 0,
    };
  } catch {
    return { failedAttempts: 0, lockUntil: 0 };
  }
}

export async function recordFailedPinAttempt(
  now = Date.now(),
  database: CatatkuDB = db,
): Promise<LockoutState> {
  const current = await loadPinLockout(database);
  const failedAttempts = current.failedAttempts + 1;
  const exponent = Math.min(Math.max(0, failedAttempts - MAX_FAILED_ATTEMPTS), MAX_LOCKOUT_EXPONENT);
  const lockUntil =
    failedAttempts >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_DURATION_MS * 2 ** exponent : 0;
  const next: LockoutState = {
    failedAttempts,
    lockUntil,
  };
  await database.security.put({
    id: 'lockout',
    payload: JSON.stringify(next),
    updatedAt: now,
  });
  return next;
}

export async function resetPinLockout(database: CatatkuDB = db): Promise<void> {
  await database.security.delete('lockout');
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
  clearActiveVaultKey(database);
  await clearPlaintextTables(database);
  await database.security.clear();
  const storage = getSafeStorage();
  storage?.removeItem(LEGACY_PIN_STORAGE_KEY);
  storage?.removeItem(LEGACY_BIOMETRIC_STORAGE_KEY);
  storage?.removeItem(CYCLE_START_DAY_STORAGE_KEY);
  storage?.removeItem(LAST_WALLET_STORAGE_KEY);
  await seedInitialData(database);
}
