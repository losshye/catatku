import type { BackupPayload } from '../domain/export';
import { type CatatkuDB, db } from './database';
import { getActiveVaultKey, mutateActiveVaultData } from './vault';

export async function restoreBackupSnapshot(
  payload: BackupPayload,
  database: CatatkuDB = db,
): Promise<void> {
  if (getActiveVaultKey(database)) {
    await mutateActiveVaultData(database, (data) => {
      data.wallets = [...payload.wallets];
      data.categories = [...payload.categories];
      data.transactions = [...payload.transactions];
      data.budgets = [...payload.budgets];
      data.recurring = [...payload.recurring];
      data.savingsGoals = [...payload.savingsGoals];
      data.bookmarks = [...payload.bookmarks];
      data.debts = [...payload.debts];
    });
    return;
  }

  await database.transaction(
    'rw',
    [
      database.wallets,
      database.categories,
      database.transactions,
      database.budgets,
      database.recurring,
      database.savingsGoals,
      database.bookmarks,
      database.debts,
    ],
    async () => {
      await Promise.all([
        database.wallets.clear(),
        database.categories.clear(),
        database.transactions.clear(),
        database.budgets.clear(),
        database.recurring.clear(),
        database.savingsGoals.clear(),
        database.bookmarks.clear(),
        database.debts.clear(),
      ]);

      await Promise.all([
        database.wallets.bulkPut(payload.wallets),
        database.categories.bulkPut(payload.categories),
        database.transactions.bulkPut(payload.transactions),
        database.budgets.bulkPut(payload.budgets),
        database.recurring.bulkPut(payload.recurring),
        database.savingsGoals.bulkPut(payload.savingsGoals),
        database.bookmarks.bulkPut(payload.bookmarks),
        database.debts.bulkPut(payload.debts),
      ]);
    },
  );
}
