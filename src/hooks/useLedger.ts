import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { type LedgerSnapshot, loadLedgerSnapshot } from '../db/ledger';
import { getCycleStartDay, SETTINGS_CHANGED_EVENT } from '../db/settings.repo';

const EMPTY_SNAPSHOT: LedgerSnapshot = {
  wallets: [],
  categories: [],
  transactions: [],
  budgets: [],
  recurring: [],
  savingsGoals: [],
  bookmarks: [],
  debts: [],
  walletsById: new Map(),
  categoriesById: new Map(),
  balances: new Map(),
  totalBalance: 0,
};

export function useLedgerSnapshot(): LedgerSnapshot {
  return useLiveQuery(() => loadLedgerSnapshot(), []) ?? EMPTY_SNAPSHOT;
}

export function useCycleStartDay(): number {
  const [day, setDay] = useState<number>(() => getCycleStartDay());

  useEffect(() => {
    function handleChange() {
      setDay(getCycleStartDay());
    }
    window.addEventListener(SETTINGS_CHANGED_EVENT, handleChange);
    return () => window.removeEventListener(SETTINGS_CHANGED_EVENT, handleChange);
  }, []);

  return day;
}
