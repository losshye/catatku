import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createCategory,
  deleteCategoryIfUnused,
  renameCategory,
  setCategoryHidden,
} from '../../src/db/categories.repo';
import { CatatkuDB, DEFAULT_WALLET_ID, seedInitialData } from '../../src/db/database';
import { loadLedgerSnapshot } from '../../src/db/ledger';

describe('categories repository', () => {
  let testDb: CatatkuDB;

  beforeEach(async () => {
    testDb = new CatatkuDB(`catatku-categories-${crypto.randomUUID()}`);
    await seedInitialData(testDb);
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('creates custom category, renames it, and hides/unhides it', async () => {
    const created = await createCategory(
      { name: 'Kopi', icon: '☕', type: 'expense' },
      testDb,
    );
    expect(created.isDefault).toBe(false);
    expect(created.isHidden).toBe(false);

    const renamed = await renameCategory(created.id, 'Ngopi', testDb);
    expect(renamed.name).toBe('Ngopi');

    const hidden = await setCategoryHidden(created.id, true, testDb);
    expect(hidden.isHidden).toBe(true);

    const shown = await setCategoryHidden(created.id, false, testDb);
    expect(shown.isHidden).toBe(false);

    const { categories: all } = await loadLedgerSnapshot(testDb);
    expect(all).toHaveLength(10);
  });

  it('prevents deleting a category that is already used in transactions, allowing hide instead', async () => {
    const custom = await createCategory(
      { name: 'Parkir', icon: '🅿️', type: 'expense' },
      testDb,
    );

    await testDb.transactions.put({
      id: 'tx-1',
      type: 'expense',
      amount: 5000,
      categoryId: custom.id,
      walletId: DEFAULT_WALLET_ID,
      toWalletId: null,
      date: '2026-11-30',
      note: 'Parkir motor',
      createdAt: Date.now(),
    });

    await expect(deleteCategoryIfUnused(custom.id, testDb)).rejects.toThrow(/sudah dipakai/i);

    const hidden = await setCategoryHidden(custom.id, true, testDb);
    expect(hidden.isHidden).toBe(true);
  });

  it('allows deleting an unused custom category', async () => {
    const custom = await createCategory(
      { name: 'Hobi', icon: '🎸', type: 'expense' },
      testDb,
    );
    await deleteCategoryIfUnused(custom.id, testDb);

    const found = await testDb.categories.get(custom.id);
    expect(found).toBeUndefined();
  });
});
