import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SettingsSheet } from '../../src/components/SettingsSheet';
import type { LedgerSnapshot } from '../../src/db/ledger';

const emptySnapshot: LedgerSnapshot = {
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

afterEach(() => {
  cleanup();
  if (typeof window.localStorage?.clear === 'function') {
    window.localStorage.clear();
  }
});

describe('F11 — SettingsSheet PIN validation notifications', () => {
  it('shows clear notifications when PIN is too short or confirmation does not match', async () => {
    render(<SettingsSheet open={true} snapshot={emptySnapshot} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Aktifkan PIN 6 Digit' }));

    const newPinInput = screen.getByPlaceholderText('PIN baru (6 digit)');
    const confirmPinInput = screen.getByPlaceholderText('Ulangi PIN baru');

    fireEvent.change(newPinInput, { target: { value: '123' } });
    expect(screen.getByRole('alert')).toHaveTextContent(/kurang panjang/i);

    fireEvent.change(newPinInput, { target: { value: '123456' } });
    fireEvent.change(confirmPinInput, { target: { value: '123457' } });
    expect(screen.getByRole('alert')).toHaveTextContent(/PIN tidak sama/i);

    fireEvent.click(screen.getByRole('button', { name: 'Simpan PIN' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/PIN tidak sama/i);
  });
});
