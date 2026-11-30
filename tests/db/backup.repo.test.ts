import { beforeEach, describe, expect, it } from 'vitest';
import { restoreBackupSnapshot } from '../../src/db/backup.repo';
import { CatatkuDB, seedInitialData } from '../../src/db/database';
import { parseBackupJson, serializeBackupJson } from '../../src/domain/export';

let testDb: CatatkuDB;

beforeEach(async () => {
  testDb = new CatatkuDB(`catatku-backup-test-${crypto.randomUUID()}`);
  await seedInitialData(testDb);
});

describe('F9 — restoreBackupSnapshot', () => {
  it('atomically replaces all local tables with validated backup data', async () => {
    const raw = serializeBackupJson({
      wallets: [
        { id: 'w-1', name: 'Dompet Baru', type: 'ewallet', initialBalance: 250000, createdAt: 10 },
      ],
      categories: [
        {
          id: 'cat-custom',
          name: 'Kopi',
          icon: '☕',
          type: 'expense',
          isDefault: false,
          isHidden: false,
          createdAt: 20,
        },
      ],
      transactions: [
        {
          id: 'tx-1',
          type: 'expense',
          amount: 18000,
          categoryId: 'cat-custom',
          walletId: 'w-1',
          toWalletId: null,
          date: '2026-04-10',
          note: 'Kopi susu',
          createdAt: 30,
        },
      ],
      budgets: [
        { id: 'b-1', categoryId: 'cat-custom', month: '2026-04', limitAmount: 300000 },
      ],
    });

    const payload = parseBackupJson(raw);
    await restoreBackupSnapshot(payload, testDb);

    expect(await testDb.wallets.toArray()).toHaveLength(1);
    expect((await testDb.wallets.get('w-1'))?.name).toBe('Dompet Baru');
    expect(await testDb.categories.toArray()).toHaveLength(1);
    expect(await testDb.transactions.toArray()).toHaveLength(1);
    expect(await testDb.budgets.toArray()).toHaveLength(1);
  });
});
