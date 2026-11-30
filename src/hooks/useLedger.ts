import { useLiveQuery } from 'dexie-react-hooks';
import { type LedgerSnapshot, loadLedgerSnapshot } from '../db/ledger';

const EMPTY_SNAPSHOT: LedgerSnapshot = {
  wallets: [],
  categories: [],
  transactions: [],
  budgets: [],
  recurring: [],
  savingsGoals: [],
  walletsById: new Map(),
  categoriesById: new Map(),
  balances: new Map(),
  totalBalance: 0,
};

export function useLedgerSnapshot(): LedgerSnapshot {
  return useLiveQuery(() => loadLedgerSnapshot(), []) ?? EMPTY_SNAPSHOT;
}
