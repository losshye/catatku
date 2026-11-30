import { beforeEach, describe, expect, it } from 'vitest';
import { CatatkuDB, DEFAULT_WALLET_ID, seedInitialData } from '../../src/db/database';
import { mergeSharedWalletPack } from '../../src/db/sharedPack.repo';
import { parseSharedWalletPack, serializeSharedWalletPack } from '../../src/domain/sharedPack';

let testDb: CatatkuDB;

beforeEach(async () => {
  testDb = new CatatkuDB(`catatku-shared-test-${crypto.randomUUID()}`);
  await seedInitialData(testDb);
});

describe('F14 — mergeSharedWalletPack', () => {
  it('merges a partner wallet and deduplicates repeated imports without touching existing local wallets', async () => {
    const raw = serializeSharedWalletPack({
      sharedBy: 'Pasangan',
      wallet: {
        id: 'w-shared',
        name: 'Dompet Keluarga',
        type: 'bank',
        initialBalance: 1_000_000,
        createdAt: 100,
      },
      categories: [
        {
          id: 'cat-bayi',
          name: 'Kebutuhan Bayi',
          icon: '🍼',
          type: 'expense',
          isDefault: false,
          isHidden: false,
          createdAt: 101,
        },
      ],
      transactions: [
        {
          id: 'tx-shared-1',
          type: 'expense',
          amount: 120_000,
          categoryId: 'cat-bayi',
          walletId: 'w-shared',
          toWalletId: null,
          date: '2026-04-14',
          note: 'Popok',
          createdAt: 200,
        },
      ],
    });

    const pack = parseSharedWalletPack(raw);
    const first = await mergeSharedWalletPack(pack, testDb);
    expect(first).toEqual({
      walletAdded: true,
      addedTransactions: 1,
      skippedTransactions: 0,
    });

    // Existing default wallet must still be untouched
    expect(await testDb.wallets.get(DEFAULT_WALLET_ID)).toBeDefined();
    expect(await testDb.wallets.get('w-shared')).toBeDefined();
    expect(await testDb.categories.get('cat-bayi')).toBeDefined();

    // Re-importing the exact same pack deduplicates cleanly
    const second = await mergeSharedWalletPack(pack, testDb);
    expect(second).toEqual({
      walletAdded: false,
      addedTransactions: 0,
      skippedTransactions: 1,
    });
  });
});
