import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, DEFAULT_WALLET_ID, seedInitialData } from '../../src/db/database';
import { HistoryScreen } from '../../src/screens/HistoryScreen';

describe('HistoryScreen edit and undo delete flow', () => {
  beforeEach(async () => {
    await db.transactions.clear();
    await db.wallets.clear();
    await db.categories.clear();
    await db.budgets.clear();
    await seedInitialData(db);
  });

  it('deletes a transaction and restores exact id and createdAt when Batalkan is clicked', async () => {
    const original = {
      id: 'tx-original-1',
      type: 'expense' as const,
      amount: 42000,
      categoryId: 'cat-makan',
      walletId: DEFAULT_WALLET_ID,
      toWalletId: null,
      date: '2026-11-30',
      note: 'Bakso urat',
      createdAt: 1700000001234,
    };
    await db.transactions.put(original);

    const user = userEvent.setup();
    render(<HistoryScreen />);

    await screen.findByText(/Bakso urat/i);
    await user.click(screen.getByRole('button', { name: /Hapus transaksi/i }));

    await waitFor(async () => {
      expect(await db.transactions.count()).toBe(0);
    });

    const undoButton = await screen.findByRole('button', { name: 'Batalkan' });
    await user.click(undoButton);

    await waitFor(async () => {
      const restored = await db.transactions.get('tx-original-1');
      expect(restored).toEqual(original);
    });
  });

  it('edits an existing transaction amount and note', async () => {
    await db.transactions.put({
      id: 'tx-edit-1',
      type: 'expense',
      amount: 20000,
      categoryId: 'cat-makan',
      walletId: DEFAULT_WALLET_ID,
      toWalletId: null,
      date: '2026-11-30',
      note: 'Kopi pagi',
      createdAt: 1700000005000,
    });

    const user = userEvent.setup();
    render(<HistoryScreen />);

    await screen.findByText(/Kopi pagi/i);
    await user.click(screen.getByRole('button', { name: /Ubah transaksi/i }));

    const amountInput = await screen.findByLabelText('Nominal (Rp)');
    await user.clear(amountInput);
    await user.type(amountInput, '30000');

    const noteInput = screen.getByLabelText('Catatan');
    await user.clear(noteInput);
    await user.type(noteInput, 'Kopi susu');

    await user.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));

    await waitFor(async () => {
      const updated = await db.transactions.get('tx-edit-1');
      expect(updated?.amount).toBe(30000);
      expect(updated?.note).toBe('Kopi susu');
    });
  });
});
