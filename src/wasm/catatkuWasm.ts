import type { CatatkuWasmDb } from '../../rust/catatku-db/pkg/catatku_db';
import type { LedgerSnapshot } from '../db/ledger';
import type { Category, Wallet } from '../domain/types';

type CatatkuWasmModule = typeof import('../../rust/catatku-db/pkg/catatku_db');
type CatatkuWasmDbInstance = CatatkuWasmDb;

interface RawRustSnapshot {
  wallets: LedgerSnapshot['wallets'];
  categories: LedgerSnapshot['categories'];
  transactions: LedgerSnapshot['transactions'];
  budgets: LedgerSnapshot['budgets'];
  recurring: LedgerSnapshot['recurring'];
  savingsGoals: LedgerSnapshot['savingsGoals'];
  bookmarks: LedgerSnapshot['bookmarks'];
  debts: LedgerSnapshot['debts'];
  walletsById: Record<string, Wallet>;
  categoriesById: Record<string, Category>;
  balances: Record<string, number>;
  totalBalance: number;
}

const listeners = new Set<() => void>();
let wasmModulePromise: Promise<CatatkuWasmModule | null> | null = null;
let wasmDbPromise: Promise<CatatkuWasmDbInstance | null> | null = null;

function hydrateSnapshot(raw: RawRustSnapshot): LedgerSnapshot {
  return {
    wallets: raw.wallets,
    categories: raw.categories,
    transactions: raw.transactions,
    budgets: raw.budgets,
    recurring: raw.recurring,
    savingsGoals: raw.savingsGoals,
    bookmarks: raw.bookmarks,
    debts: raw.debts,
    walletsById: new Map(Object.entries(raw.walletsById)),
    categoriesById: new Map(Object.entries(raw.categoriesById)),
    balances: new Map(Object.entries(raw.balances)),
    totalBalance: raw.totalBalance,
  };
}

/**
 * Lazily initializes the Rust/WASM module (`catatku-db` + `catatku-domain`).
 * Returns `null` in non-browser / jsdom test environments where WASM fetch is unavailable.
 */
export function initCatatkuWasm(): Promise<CatatkuWasmModule | null> {
  if (wasmModulePromise) return wasmModulePromise;
  if (typeof window === 'undefined' || typeof WebAssembly === 'undefined') {
    return Promise.resolve(null);
  }
  wasmModulePromise = (async () => {
    try {
      const mod = await import('../../rust/catatku-db/pkg/catatku_db');
      await mod.default();
      return mod;
    } catch {
      return null;
    }
  })();
  return wasmModulePromise;
}

/**
 * Opens the Rust `IndexedDbBackend` (`catatku-db` at native IndexedDB version 50,
 * schema-compatible with Dexie `version(5)`).
 */
export function openRustDb(dbName = 'catatku-db'): Promise<CatatkuWasmDbInstance | null> {
  if (wasmDbPromise) return wasmDbPromise;
  wasmDbPromise = (async () => {
    const mod = await initCatatkuWasm();
    if (!mod) return null;
    try {
      return await mod.CatatkuWasmDb.open(dbName);
    } catch {
      return null;
    }
  })();
  return wasmDbPromise;
}

export async function loadRustLedgerSnapshot(): Promise<LedgerSnapshot | null> {
  const db = await openRustDb();
  if (!db) return null;
  const raw = JSON.parse(await db.loadLedgerSnapshotJson()) as RawRustSnapshot;
  return hydrateSnapshot(raw);
}

export async function getRustDevDatasetSnapshot(
  mode: 'empty' | 'one' | 'many' | 'worst',
  nowMs: number = Date.now(),
): Promise<LedgerSnapshot | null> {
  const mod = await initCatatkuWasm();
  if (!mod) return null;
  const raw = JSON.parse(mod.getDevDatasetSnapshotJson(mode, nowMs)) as RawRustSnapshot;
  return hydrateSnapshot(raw);
}

export function subscribeRustDbChanges(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyRustDbChanged(): void {
  for (const listener of listeners) {
    listener();
  }
}
