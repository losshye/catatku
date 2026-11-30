import { useRef, useState } from 'react';
import { restoreBackupSnapshot } from '../db/backup.repo';
import type { LedgerSnapshot } from '../db/ledger';
import { toLocalDateString } from '../domain/date';
import {
  type BackupPayload,
  exportTransactionsToCsv,
  parseBackupJson,
  serializeBackupJson,
} from '../domain/export';
import { BottomSheet } from './BottomSheet';

interface SettingsSheetProps {
  open: boolean;
  snapshot: LedgerSnapshot;
  onClose: () => void;
}

function downloadTextFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function SettingsSheet({ open, snapshot, onClose }: SettingsSheetProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);

  const today = toLocalDateString();

  function handleExportCsv() {
    setErrorMessage(null);
    const csv = exportTransactionsToCsv(
      snapshot.transactions,
      snapshot.categoriesById,
      snapshot.walletsById,
    );
    downloadTextFile(csv, `catatku-transaksi-${today}.csv`, 'text/csv;charset=utf-8');
    setStatusMessage(`CSV diunduh (${snapshot.transactions.length} transaksi).`);
  }

  function handlePrintPdf() {
    setErrorMessage(null);
    onClose();
    setTimeout(() => {
      window.print();
    }, 150);
  }

  function handleDownloadBackup() {
    setErrorMessage(null);
    const json = serializeBackupJson({
      wallets: snapshot.wallets,
      categories: snapshot.categories,
      transactions: snapshot.transactions,
      budgets: snapshot.budgets,
    });
    downloadTextFile(json, `catatku-backup-${today}.json`, 'application/json;charset=utf-8');
    setStatusMessage('Backup JSON berhasil diunduh.');
  }

  async function handleSelectBackupFile(e: React.ChangeEvent<HTMLInputElement>) {
    setStatusMessage(null);
    setErrorMessage(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      setPendingRestore(parsed);
    } catch (err) {
      setPendingRestore(null);
      setErrorMessage(err instanceof Error ? err.message : 'File backup tidak valid');
    }
  }

  async function handleConfirmRestore() {
    if (!pendingRestore || isRestoring) return;
    setIsRestoring(true);
    setErrorMessage(null);
    try {
      await restoreBackupSnapshot(pendingRestore);
      setStatusMessage(
        `Data dipulihkan (${pendingRestore.transactions.length} transaksi, ${pendingRestore.wallets.length} dompet).`,
      );
      setPendingRestore(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal memulihkan data');
    } finally {
      setIsRestoring(false);
    }
  }

  return (
    <BottomSheet open={open} title="Pengaturan & Data" onClose={onClose}>
      <div className="space-y-5">
        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Ekspor & Cetak
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="pressable card-surface min-h-[44px] rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--text)]"
            >
              Unduh CSV
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="pressable card-surface min-h-[44px] rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--text)]"
            >
              Cetak / PDF
            </button>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            CSV dapat dibuka langsung di Excel atau Google Sheets. Cetak PDF memakai tampilan cetak
            browser.
          </p>
        </section>

        <section className="space-y-2.5 border-t border-[var(--border)] pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Backup & Pulihkan
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="pressable min-h-[44px] rounded-xl bg-[var(--accent)] px-3 py-2.5 text-sm font-semibold text-[var(--accent-text)]"
            >
              Backup JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="pressable card-surface min-h-[44px] rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--text)]"
            >
              Pulihkan JSON
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleSelectBackupFile}
            className="hidden"
            aria-label="Pilih file backup JSON"
          />

          {pendingRestore && (
            <div className="rounded-xl border border-[var(--warning)] bg-[var(--warning-soft)] p-3 text-xs space-y-2">
              <p className="font-medium text-[var(--warning)]">
                Timpa semua data lokal dengan backup ini? ({pendingRestore.wallets.length} dompet,{' '}
                {pendingRestore.transactions.length} transaksi, {pendingRestore.budgets.length}{' '}
                anggaran)
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleConfirmRestore}
                  disabled={isRestoring}
                  className="pressable min-h-[40px] flex-1 rounded-lg bg-[var(--danger)] px-3 font-semibold text-white disabled:opacity-50"
                >
                  {isRestoring ? 'Memulihkan...' : 'Ya, timpa data'}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingRestore(null)}
                  className="pressable card-surface min-h-[40px] rounded-lg px-3 font-medium text-[var(--text)]"
                >
                  Batal
                </button>
              </div>
            </div>
          )}
        </section>

        {statusMessage && (
          <p
            role="status"
            className="rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-xs font-medium text-[var(--accent)]"
          >
            {statusMessage}
          </p>
        )}

        {errorMessage && (
          <p
            role="alert"
            className="rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger)]"
          >
            {errorMessage}
          </p>
        )}
      </div>
    </BottomSheet>
  );
}
