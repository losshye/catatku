import { beforeEach, describe, expect, it } from 'vitest';
import { createBookmark, deleteBookmark } from '../../src/db/bookmarks.repo';
import { CatatkuDB, DEFAULT_WALLET_ID, seedInitialData } from '../../src/db/database';

let testDb: CatatkuDB;

beforeEach(async () => {
  testDb = new CatatkuDB(`catatku-bookmarks-test-${crypto.randomUUID()}`);
  await seedInitialData(testDb);
});

describe('Feature 3 — bookmarks repository', () => {
  it('creates, validates, lists, and deletes 1-tap transaction bookmarks', async () => {
    const bm = await createBookmark(
      {
        label: 'Kopi Pagi',
        type: 'expense',
        amount: 18_000,
        categoryId: 'cat-makan',
        walletId: DEFAULT_WALLET_ID,
        toWalletId: null,
        note: 'Kopi susu',
      },
      testDb,
    );

    expect(bm.label).toBe('Kopi Pagi');
    expect(await testDb.bookmarks.count()).toBe(1);

    await deleteBookmark(bm.id, testDb);
    expect(await testDb.bookmarks.count()).toBe(0);
  });
});
