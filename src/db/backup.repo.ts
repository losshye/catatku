import type { BackupPayload } from '../domain/export';
import { type CatatkuDB, db } from './database';

export async function restoreBackupSnapshot(
  payload: BackupPayload,
  database: CatatkuDB = db,
): Promise<void> {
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

      await Promise.all([
        database.wallets.bulkPut(payload.wallets),
        database.categories.bulkPut(payload.categories),
        database.transactions.bulkPut(payload.transactions),
        database.budgets.bulkPut(payload.budgets),
        database.recurring.bulkPut(payload.recurring),
        database.savingsGoals.bulkPut(payload.savingsGoals),
      ]);
    },
  );
}
