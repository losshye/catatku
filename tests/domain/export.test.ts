import { describe, expect, it } from 'vitest';
import {
  exportTransactionsToCsv,
  parseBackupJson,
  sanitizeCsvCell,
  serializeBackupJson,
} from '../../src/domain/export';
import type { Budget, Category, Transaction, Wallet } from '../../src/domain/types';

const sampleWallets: Wallet[] = [
  { id: 'w-tunai', name: 'Tunai', type: 'cash', initialBalance: 100000, createdAt: 1000 },
  { id: 'w-bca', name: 'BCA', type: 'bank', initialBalance: 500000, createdAt: 2000 },
];

const sampleCategories: Category[] = [
  {
    id: 'cat-makan',
    name: 'Makan',
    icon: '🍽️',
    type: 'expense',
    isDefault: true,
    isHidden: false,
    createdAt: 1000,
  },
];

const sampleTransactions: Transaction[] = [
  {
    id: 'tx-1',
    type: 'expense',
    amount: 25000,
    categoryId: 'cat-makan',
    walletId: 'w-tunai',
    toWalletId: null,
    date: '2026-04-12',
    note: '=SUM(A1:A2), nasi "goreng"',
    createdAt: 3000,
  },
  {
    id: 'tx-2',
    type: 'transfer',
    amount: 150000,
    categoryId: null,
    walletId: 'w-bca',
    toWalletId: 'w-tunai',
    date: '2026-04-13',
    note: 'Tarik tunai',
    createdAt: 4000,
  },
];

const sampleBudgets: Budget[] = [
  { id: 'b-1', categoryId: 'cat-makan', month: '2026-04', limitAmount: 1000000 },
];

describe('F9 — CSV export & formula sanitization', () => {
  it('prefixes single quote on spreadsheet formula triggers and quotes RFC-4180 special chars', () => {
    expect(sanitizeCsvCell('=1+1')).toBe("'=1+1");
    expect(sanitizeCsvCell('+cmd')).toBe("'+cmd");
    expect(sanitizeCsvCell('-100')).toBe("'-100");
    expect(sanitizeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(sanitizeCsvCell('\tfoo')).toBe("'\tfoo");
    expect(sanitizeCsvCell('halo, "dunia"')).toBe('"halo, ""dunia"""');
    expect(sanitizeCsvCell('=SUM(A1:A2), nasi "goreng"')).toBe(
      '"\'=SUM(A1:A2), nasi ""goreng"""',
    );
  });

  it('exports transactions to UTF-8 BOM CSV with Indonesian headers and safe cells', () => {
    const csv = exportTransactionsToCsv(
      sampleTransactions,
      new Map(sampleCategories.map((c) => [c.id, c])),
      new Map(sampleWallets.map((w) => [w.id, w])),
    );

    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toBe('Tanggal,Jenis,Kategori,Dompet,Dompet Tujuan,Nominal,Catatan');
    expect(lines[1]).toBe(
      '2026-04-12,Pengeluaran,Makan,Tunai,,25000,"\'=SUM(A1:A2), nasi ""goreng"""',
    );
    expect(lines[2]).toBe('2026-04-13,Transfer,Transfer,BCA,Tunai,150000,Tarik tunai');
  });
});

describe('F9 — JSON backup & restore validation', () => {
  it('roundtrips a valid backup snapshot', () => {
    const json = serializeBackupJson({
      wallets: sampleWallets,
      categories: sampleCategories,
      transactions: sampleTransactions,
      budgets: sampleBudgets,
    });

    const parsed = parseBackupJson(json);
    expect(parsed.version).toBe(1);
    expect(parsed.wallets).toEqual(sampleWallets);
    expect(parsed.categories).toEqual(sampleCategories);
    expect(parsed.transactions).toEqual(sampleTransactions);
    expect(parsed.budgets).toEqual(sampleBudgets);
  });

  it('rejects malformed JSON, float amounts, negative amounts, and invalid dates', () => {
    expect(() => parseBackupJson('not json')).toThrow();

    const floatBackup = JSON.stringify({
      version: 1,
      exportedAt: '2026-04-12T00:00:00.000Z',
      wallets: sampleWallets,
      categories: sampleCategories,
      transactions: [{ ...sampleTransactions[0], amount: 12500.5 }],
      budgets: [],
    });
    expect(() => parseBackupJson(floatBackup)).toThrow();

    const negativeBackup = JSON.stringify({
      version: 1,
      exportedAt: '2026-04-12T00:00:00.000Z',
      wallets: sampleWallets,
      categories: sampleCategories,
      transactions: [{ ...sampleTransactions[0], amount: -5000 }],
      budgets: [],
    });
    expect(() => parseBackupJson(negativeBackup)).toThrow();

    const badDateBackup = JSON.stringify({
      version: 1,
      exportedAt: '2026-04-12T00:00:00.000Z',
      wallets: sampleWallets,
      categories: sampleCategories,
      transactions: [{ ...sampleTransactions[0], date: '12-04-2026' }],
      budgets: [],
    });
    expect(() => parseBackupJson(badDateBackup)).toThrow();
  });
});
