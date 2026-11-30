import { beforeEach, describe, expect, it } from 'vitest';
import { CatatkuDB, seedInitialData } from '../../src/db/database';
import { loadLedgerSnapshot } from '../../src/db/ledger';
import {
  loadPinRecord,
  removePin,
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

    await savePin('135790', testDb);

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

    const unlockedSnapshot = await loadLedgerSnapshot(testDb);
    expect(unlockedSnapshot.transactions).toHaveLength(1);
    expect(unlockedSnapshot.transactions[0].note).toBe('Nasi Padang Rahasia');

    await removePin(testDb);
    expect(await testDb.security.get('vault')).toBeUndefined();
    expect(await testDb.transactions.count()).toBe(1);
  });
});
