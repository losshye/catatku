import type { SharedWalletPack } from '../domain/sharedPack';
import { type CatatkuDB, db } from './database';
import { getActiveVaultKey, mutateActiveVaultData } from './vault';

export interface MergeSharedPackResult {
  walletAdded: boolean;
  addedTransactions: number;
  skippedTransactions: number;
}

export async function mergeSharedWalletPack(
  pack: SharedWalletPack,
  database: CatatkuDB = db,
): Promise<MergeSharedPackResult> {
  if (getActiveVaultKey(database)) {
    return mutateActiveVaultData(database, (data) => {
      let walletAdded = false;
      if (!data.wallets.some((w) => w.id === pack.wallet.id)) {
        data.wallets.push(pack.wallet);
        walletAdded = true;
      }

      for (const cat of pack.categories) {
        if (!data.categories.some((c) => c.id === cat.id)) {
          data.categories.push(cat);
        }
      }

      let addedTransactions = 0;
      let skippedTransactions = 0;
      const existingTxIds = new Set(data.transactions.map((t) => t.id));

      for (const tx of pack.transactions) {
        if (existingTxIds.has(tx.id)) {
          skippedTransactions += 1;
        } else {
          data.transactions.push(tx);
          existingTxIds.add(tx.id);
          addedTransactions += 1;
        }
      }

      return { walletAdded, addedTransactions, skippedTransactions };
    });
  }

  return database.transaction(
    'rw',
    [database.wallets, database.categories, database.transactions],
    async () => {
      const existingWallet = await database.wallets.get(pack.wallet.id);
      let walletAdded = false;
      if (!existingWallet) {
        await database.wallets.add(pack.wallet);
        walletAdded = true;
      }

      for (const cat of pack.categories) {
        const existingCat = await database.categories.get(cat.id);
        if (!existingCat) {
          await database.categories.add(cat);
        }
      }

      let addedTransactions = 0;
      let skippedTransactions = 0;

      for (const tx of pack.transactions) {
        const existingTx = await database.transactions.get(tx.id);
        if (existingTx) {
          skippedTransactions += 1;
        } else {
          await database.transactions.add(tx);
          addedTransactions += 1;
        }
      }

      return { walletAdded, addedTransactions, skippedTransactions };
    },
  );
}
