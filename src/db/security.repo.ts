import { hashPin, type PinRecord } from '../domain/pin';
import { type CatatkuDB, db, seedInitialData } from './database';

const PIN_STORAGE_KEY = 'catatku:pin:v1';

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

export function getPinRecord(): PinRecord | null {
  const storage = getSafeStorage();
  if (!storage) return null;
  const raw = storage.getItem(PIN_STORAGE_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<PinRecord>;
    if (
      parsed.algorithm === 'PBKDF2-SHA256' &&
      typeof parsed.iterations === 'number' &&
      typeof parsed.saltHex === 'string' &&
      typeof parsed.hashHex === 'string' &&
      typeof parsed.updatedAt === 'number'
    ) {
      return parsed as PinRecord;
    }
  } catch {
    return null;
  }
  return null;
}

export async function savePin(pin: string): Promise<PinRecord> {
  const record = await hashPin(pin);
  const storage = getSafeStorage();
  if (!storage) {
    throw new Error('Penyimpanan lokal tidak tersedia');
  }
  storage.setItem(PIN_STORAGE_KEY, JSON.stringify(record));
  return record;
}

export function removePin(): void {
  const storage = getSafeStorage();
  storage?.removeItem(PIN_STORAGE_KEY);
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
  removePin();
  await seedInitialData(database);
}
