import { beforeEach, describe, expect, it } from 'vitest';
import { CatatkuDB, seedInitialData } from '../../src/db/database';
import { loadLedgerSnapshot } from '../../src/db/ledger';
import {
  loadPinRecord,
  recordFailedPinAttempt,
  recoverPinWithPhrase,
  removePin,
  resetAllLocalData,
  savePin,
  verifyAndUnlockWithPin,
} from '../../src/db/security.repo';
import { addTransaction } from '../../src/db/transactions.repo';
import { clearActiveVaultKey } from '../../src/db/vault';
import { verifyPin } from '../../src/domain/pin';

let testDb: CatatkuDB;

beforeEach(async () => {
  testDb = new CatatkuDB(`catatku-security-test-${crypto.randomUUID()}`);
  await seedInitialData(testDb);
  if (typeof window.localStorage?.clear === 'function') {
    window.localStorage.clear();
  }
});

describe('F11 — security repository (IndexedDB AES-256-GCM vault)', () => {
  it('encrypts all data at rest in IndexedDB and cannot be bypassed by deleting pin row', async () => {
    await addTransaction(
      {
        type: 'expense',
        amount: 45_000,
        categoryId: 'cat-makan',
        walletId: 'wallet-tunai',
        toWalletId: null,
        date: '2026-04-15',
        note: 'Nasi Padang Rahasia',
      },
      testDb,
    );

    const { recoveryPhrase } = await savePin('135790', testDb);
    expect(recoveryPhrase).not.toBeNull();
    expect(recoveryPhrase!.split(' ')).toHaveLength(12);

    // Plaintext tables must be cleared once PIN vault is active
    expect(await testDb.wallets.count()).toBe(0);
    expect(await testDb.transactions.count()).toBe(0);

    // Raw vault payload must not leak plaintext transaction data
    const vaultEntry = await testDb.security.get('vault');
    expect(vaultEntry).toBeDefined();
    expect(vaultEntry?.payload).not.toContain('Nasi Padang Rahasia');
    expect(vaultEntry?.payload).not.toContain('45000');

    const loaded = await loadPinRecord(testDb);
    expect(loaded).not.toBeNull();
    expect(await verifyPin('135790', loaded!)).toBe(true);

    // Simulate attacker deleting the 'pin' row in DevTools & reloading (clearing RAM key)
    await testDb.security.delete('pin');
    clearActiveVaultKey(testDb);

    // Wrong PIN still fails; right PIN still unlocks the encrypted vault directly
    expect(await verifyAndUnlockWithPin('000000', null, testDb)).toBe(false);
    expect(await verifyAndUnlockWithPin('135790', null, testDb)).toBe(true);

    // Simulate forgetting PIN: lock again, then recover with 12-word phrase and set new PIN
    clearActiveVaultKey(testDb);
    expect(await recoverPinWithPhrase('kata salah semua '.repeat(4).trim(), '987654', testDb)).toBeNull();
    const newRecord = await recoverPinWithPhrase(recoveryPhrase!, '987654', testDb);
    expect(newRecord).not.toBeNull();

    const unlockedSnapshot = await loadLedgerSnapshot(testDb);
    expect(unlockedSnapshot.transactions).toHaveLength(1);
    expect(unlockedSnapshot.transactions[0].note).toBe('Nasi Padang Rahasia');

    await removePin(testDb);
    expect(await testDb.security.get('vault')).toBeUndefined();
    expect(await testDb.transactions.count()).toBe(1);
  }, 30_000);

  it('enforces exponential lockout on failed attempts and clears localStorage on reset', async () => {
    await savePin('135790', testDb);
    clearActiveVaultKey(testDb);

    const baseNow = Date.now();
    for (let i = 0; i < 4; i += 1) {
      const state = await recordFailedPinAttempt(baseNow, testDb);
      expect(state.lockUntil).toBe(0);
    }

    const fifth = await recordFailedPinAttempt(baseNow, testDb);
    expect(fifth.failedAttempts).toBe(5);
    expect(fifth.lockUntil).toBe(baseNow + 30_000);

    // Direct repo unlock must fail while lockout is active even with valid PIN
    expect(await verifyAndUnlockWithPin('135790', null, testDb)).toBe(false);

    const sixth = await recordFailedPinAttempt(baseNow, testDb);
    expect(sixth.failedAttempts).toBe(6);
    expect(sixth.lockUntil).toBe(baseNow + 60_000);

    if (typeof window.localStorage?.setItem === 'function') {
      window.localStorage.setItem('catatku:cycle-start-day:v1', '25');
      window.localStorage.setItem('catatku:last-wallet:v1', 'wallet-tunai');
    }
    await resetAllLocalData(testDb);
    expect(await testDb.security.count()).toBe(0);
    if (typeof window.localStorage?.getItem === 'function') {
      expect(window.localStorage.getItem('catatku:cycle-start-day:v1')).toBeNull();
      expect(window.localStorage.getItem('catatku:last-wallet:v1')).toBeNull();
    }
  }, 30_000);
});
