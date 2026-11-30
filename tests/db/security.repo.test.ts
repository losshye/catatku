import { beforeEach, describe, expect, it } from 'vitest';
import { CatatkuDB, seedInitialData } from '../../src/db/database';
import { loadPinRecord, removePin, savePin } from '../../src/db/security.repo';
import { verifyPin } from '../../src/domain/pin';

let testDb: CatatkuDB;

beforeEach(async () => {
  testDb = new CatatkuDB(`catatku-security-test-${crypto.randomUUID()}`);
  await seedInitialData(testDb);
  if (typeof window.localStorage?.clear === 'function') {
    window.localStorage.clear();
  }
});

describe('F11 — security repository (IndexedDB opaque storage)', () => {
  it('stores PIN hash as an opaque payload in IndexedDB and leaves localStorage empty', async () => {
    await savePin('135790', testDb);

    if (typeof window.localStorage?.getItem === 'function') {
      expect(window.localStorage.getItem('catatku:pin:v1')).toBeNull();
    }

    const rawEntry = await testDb.security.get('pin');
    expect(rawEntry).toBeDefined();
    expect(rawEntry?.payload).not.toContain('PBKDF2');
    expect(rawEntry?.payload).not.toContain('saltHex');
    expect(rawEntry?.payload).not.toContain('135790');

    const loaded = await loadPinRecord(testDb);
    expect(loaded).not.toBeNull();
    expect(await verifyPin('135790', loaded!)).toBe(true);
    expect(await verifyPin('000000', loaded!)).toBe(false);

    await removePin(testDb);
    expect(await loadPinRecord(testDb)).toBeNull();
  });
});
