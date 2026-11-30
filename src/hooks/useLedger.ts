import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { type LedgerSnapshot, loadLedgerSnapshot } from '../db/ledger';
import { getCycleStartDay, SETTINGS_CHANGED_EVENT } from '../db/settings.repo';
import {
  DEV_DATA_CHANGED_EVENT,
  type DevDatasetMode,
  getDevDatasetMode,
  getDevDatasetSnapshot,
} from '../dev/worstCaseLedger';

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
  const live = useLiveQuery(() => loadLedgerSnapshot(), []) ?? EMPTY_SNAPSHOT;
  const [devMode, setDevMode] = useState<DevDatasetMode>(() => getDevDatasetMode());

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const handleChange = () => setDevMode(getDevDatasetMode());
    window.addEventListener(DEV_DATA_CHANGED_EVENT, handleChange);
    return () => window.removeEventListener(DEV_DATA_CHANGED_EVENT, handleChange);
  }, []);

  if (import.meta.env.DEV && devMode !== 'demo') {
    return getDevDatasetSnapshot(devMode);
  }
  return live;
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
