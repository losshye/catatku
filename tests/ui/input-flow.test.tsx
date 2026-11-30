import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, DEFAULT_WALLET_ID, seedInitialData } from '../../src/db/database';
import { createWallet } from '../../src/db/wallets.repo';
import { InputScreen } from '../../src/screens/InputScreen';

describe('InputScreen quick input flow', () => {
  beforeEach(async () => {
    await db.transactions.clear();
    await db.wallets.clear();
    await db.categories.clear();
    await db.budgets.clear();
    window.localStorage?.clear?.();
    await seedInitialData(db);
  });

  it('records an expense in 3 logical steps (amount, category, Simpan) with auto-filled wallet and date', async () => {
    const user = userEvent.setup();
    render(<InputScreen />);

    await screen.findByRole('button', { name: /Makan/i });

    // Step 1: Enter nominal 25000 via keypad (multi-digit = 1 logical step)
    await user.click(screen.getByRole('button', { name: '2' }));
    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: '000' }));

    // Step 2: Pick category
    await user.click(screen.getByRole('button', { name: /Makan/i }));

    // Step 3: Tap Simpan
    await user.click(screen.getByRole('button', { name: 'Simpan' }));

    await waitFor(async () => {
      const txs = await db.transactions.toArray();
      expect(txs).toHaveLength(1);
      expect(txs[0]).toMatchObject({
        type: 'expense',
        amount: 25000,
        categoryId: 'cat-makan',
        walletId: DEFAULT_WALLET_ID,
        toWalletId: null,
      });
    });
  });

  it('supports transfer with destination wallet, custom date, and note', async () => {
    const bank = await createWallet({ name: 'BCA', type: 'bank', initialBalance: 500000 }, db);
    const user = userEvent.setup();
    render(<InputScreen />);

    await screen.findByRole('button', { name: 'Transfer' });

    await user.click(screen.getByRole('button', { name: 'Transfer' }));
    await user.click(screen.getByRole('button', { name: '1' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(screen.getByRole('button', { name: '000' }));

    await user.selectOptions(screen.getByLabelText('Dompet asal'), bank.id);
    await user.selectOptions(screen.getByLabelText('Dompet tujuan'), DEFAULT_WALLET_ID);

    const dateInput = screen.getByLabelText('Tanggal');
    await user.clear(dateInput);
    await user.type(dateInput, '2026-11-29');

    await user.type(screen.getByLabelText('Catatan'), 'Tarik tunai ATM');
    await user.click(screen.getByRole('button', { name: 'Simpan' }));

    await waitFor(async () => {
      const txs = await db.transactions.toArray();
      expect(txs).toHaveLength(1);
      expect(txs[0]).toMatchObject({
        type: 'transfer',
        amount: 100000,
        categoryId: null,
        walletId: bank.id,
        toWalletId: DEFAULT_WALLET_ID,
        date: '2026-11-29',
        note: 'Tarik tunai ATM',
      });
    });
  });
});
