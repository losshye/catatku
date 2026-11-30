import type { SharedWalletPack } from '../domain/sharedPack';
import { type CatatkuDB, db } from './database';

export interface MergeSharedPackResult {
  walletAdded: boolean;
  addedTransactions: number;
  skippedTransactions: number;
}

export async function mergeSharedWalletPack(
  pack: SharedWalletPack,
  database: CatatkuDB = db,
): Promise<MergeSharedPackResult> {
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
