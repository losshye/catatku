import { useState, type FormEvent } from 'react';
import { createWallet, updateWallet } from '../db/wallets.repo';
import { formatRupiah, parseRupiahDigits } from '../domain/money';
import type { Wallet, WalletType } from '../domain/types';
import { WALLET_TYPE_LABELS } from '../domain/wallet';
import { BottomSheet } from './BottomSheet';

interface WalletSheetProps {
  open: boolean;
  wallets: Wallet[];
  balances: Map<string, number>;
  onClose: () => void;
}

export function WalletSheet({ open, wallets, balances, onClose }: WalletSheetProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('cash');
  const [initialBalanceText, setInitialBalanceText] = useState('0');
  const [error, setError] = useState<string | null>(null);

  function resetForm() {
    setEditingId(null);
    setName('');
    setType('cash');
    setInitialBalanceText('0');
    setError(null);
  }

  function handleClose() {
    resetForm();
    onClose();
  }

  function startEdit(wallet: Wallet) {
    setEditingId(wallet.id);
    setName(wallet.name);
    setType(wallet.type);
    setInitialBalanceText(String(wallet.initialBalance));
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsedBalance = parseRupiahDigits(initialBalanceText);

    try {
      if (editingId) {
        await updateWallet(editingId, {
          name,
          type,
          initialBalance: parsedBalance,
        });
      } else {
        await createWallet({
          name,
          type,
          initialBalance: parsedBalance,
        });
      }
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan dompet.');
    }
  }

  return (
    <BottomSheet open={open} title="Kelola Dompet" onClose={handleClose}>
      <ul className="mb-5 space-y-2">
        {wallets.map((w) => (
          <li
            key={w.id}
            className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5"
          >
            <div>
              <p className="font-medium">{w.name}</p>
              <p className="text-xs text-[var(--text-muted)]">
                {WALLET_TYPE_LABELS[w.type]} · Saldo awal{' '}
                <span className="tabular-nums">{formatRupiah(w.initialBalance)}</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="tabular-nums text-sm font-semibold">
                {formatRupiah(balances.get(w.id) ?? w.initialBalance)}
              </span>
              <button
                type="button"
                onClick={() => startEdit(w)}
                className="min-h-[44px] rounded-lg border border-[var(--border)] px-3 text-xs font-medium"
              >
                Ubah
              </button>
            </div>
          </li>
        ))}
      </ul>

      <form onSubmit={handleSubmit} className="space-y-3 border-t border-[var(--border)] pt-4">
        <h3 className="text-sm font-semibold">
          {editingId ? 'Ubah Dompet' : 'Tambah Dompet Baru'}
        </h3>

        <div>
          <label htmlFor="wallet-name" className="mb-1 block text-xs text-[var(--text-muted)]">
            Nama dompet
          </label>
          <input
            id="wallet-name"
            type="text"
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: BCA, GoPay"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="wallet-type" className="mb-1 block text-xs text-[var(--text-muted)]">
            Jenis dompet
          </label>
          <select
            id="wallet-type"
            value={type}
            onChange={(e) => setType(e.target.value as WalletType)}
            className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
          >
            <option value="cash">Tunai</option>
            <option value="bank">Rekening Bank</option>
            <option value="ewallet">E-Wallet</option>
          </select>
        </div>

        <div>
          <label htmlFor="wallet-initial" className="mb-1 block text-xs text-[var(--text-muted)]">
            Saldo awal (Rp)
          </label>
          <input
            id="wallet-initial"
            type="text"
            inputMode="numeric"
            value={initialBalanceText}
            onChange={(e) => setInitialBalanceText(e.target.value.replace(/[^\d]/g, ''))}
            className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
          />
        </div>

        {error && <p className="text-xs text-[var(--danger)]">{error}</p>}

        <div className="flex gap-2">
          <button
            type="submit"
            className="pressable min-h-[44px] flex-1 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)]"
          >
            {editingId ? 'Simpan Perubahan' : 'Tambah Dompet'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[44px] rounded-xl border border-[var(--border)] px-4 text-sm"
            >
              Batal
            </button>
          )}
        </div>
      </form>
    </BottomSheet>
  );
}
