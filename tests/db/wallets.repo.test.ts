import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CatatkuDB, DEFAULT_WALLET_ID, seedInitialData } from '../../src/db/database';
import { loadLedgerSnapshot } from '../../src/db/ledger';
import { createWallet, updateWallet } from '../../src/db/wallets.repo';

describe('wallets repository', () => {
  let testDb: CatatkuDB;

  beforeEach(async () => {
    testDb = new CatatkuDB(`catatku-wallets-${crypto.randomUUID()}`);
    await seedInitialData(testDb);
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('creates bank and ewallet accounts and persists them', async () => {
    await createWallet({ name: 'BCA', type: 'bank', initialBalance: 1000000 }, testDb);
    await createWallet({ name: 'GoPay', type: 'ewallet', initialBalance: 250000 }, testDb);

    const { wallets } = await loadLedgerSnapshot(testDb);
    expect(wallets).toHaveLength(3);
    expect(wallets.map((w) => w.name)).toEqual(['Tunai', 'BCA', 'GoPay']);
  });

  it('updates wallet name, type, and initialBalance', async () => {
    const updated = await updateWallet(
      DEFAULT_WALLET_ID,
      { name: 'Dompet Saku', initialBalance: 50000 },
      testDb,
    );

    expect(updated.name).toBe('Dompet Saku');
    expect(updated.initialBalance).toBe(50000);
  });

  it('rejects non-integer or negative initialBalance and empty wallet name', async () => {
    await expect(
      createWallet({ name: 'OVO', type: 'ewallet', initialBalance: 100.5 }, testDb),
    ).rejects.toThrow();
    await expect(
      createWallet({ name: 'OVO', type: 'ewallet', initialBalance: -1000 }, testDb),
    ).rejects.toThrow();
    await expect(
      createWallet({ name: '   ', type: 'cash', initialBalance: 0 }, testDb),
    ).rejects.toThrow();
  });
});
