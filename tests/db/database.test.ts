import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CatatkuDB, seedInitialData } from '../../src/db/database';

describe('CatatkuDB seedInitialData', () => {
  let testDb: CatatkuDB;

  beforeEach(() => {
    testDb = new CatatkuDB(`catatku-test-${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('seeds 1 default Tunai wallet with Rp 0 and 9 default categories idempotently', async () => {
    await seedInitialData(testDb);
    await seedInitialData(testDb);

    const wallets = await testDb.wallets.orderBy('createdAt').toArray();
    const categories = await testDb.categories.orderBy('createdAt').toArray();

    expect(wallets).toHaveLength(1);
    expect(wallets[0]).toMatchObject({
      name: 'Tunai',
      type: 'cash',
      initialBalance: 0,
    });

    expect(categories).toHaveLength(9);
    expect(categories.map((c) => c.name)).toEqual([
      'Makan',
      'Transportasi',
      'Belanja',
      'Tagihan',
      'Hiburan',
      'Kesehatan',
      'Pendidikan',
      'Gaji',
      'Lainnya',
    ]);
    expect(categories.find((c) => c.name === 'Gaji')?.type).toBe('income');
    expect(categories.find((c) => c.name === 'Lainnya')?.type).toBe('both');
    expect(categories.find((c) => c.name === 'Makan')?.type).toBe('expense');
  });
});
