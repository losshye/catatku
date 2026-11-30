import { useEffect, useRef, useState } from 'react';
import { restoreBackupSnapshot } from '../db/backup.repo';
import type { LedgerSnapshot } from '../db/ledger';
import { createRecurringRule, deleteRecurringRule } from '../db/recurring.repo';
import {
  generateNewRecoveryPhrase,
  loadBiometricCredentialId,
  loadPinRecord,
  removeBiometricCredentialId,
  removePin,
  saveBiometricCredentialId,
  savePin,
} from '../db/security.repo';
import { mergeSharedWalletPack } from '../db/sharedPack.repo';
import { getCycleStartDay, setCycleStartDay } from '../db/settings.repo';
import { isBiometricSupported, registerLocalBiometricCredential } from '../domain/biometric';
import { filterCategoriesForTransaction } from '../domain/category';
import { formatDayLabel, toLocalDateString } from '../domain/date';
import {
  type BackupPayload,
  exportTransactionsToCsv,
  parseBackupJson,
  serializeBackupJson,
} from '../domain/export';
import { formatRupiah, parseRupiahDigits } from '../domain/money';
import { verifyPin } from '../domain/pin';
import { RECURRING_FREQUENCY_LABELS } from '../domain/recurring';
import {
  parseSharedWalletPack,
  serializeSharedWalletPack,
  type SharedWalletPack,
} from '../domain/sharedPack';
import type { RecurringFrequency } from '../domain/types';
import { BottomSheet } from './BottomSheet';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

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
  const sharedInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const [pendingSharedPack, setPendingSharedPack] = useState<SharedWalletPack | null>(null);
  const [sharedWalletId, setSharedWalletId] = useState('');
  const [sharedByName, setSharedByName] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);

  const [hasPin, setHasPin] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [hasBiometric, setHasBiometric] = useState(false);
  const [cycleDay, setCycleDay] = useState<number>(() => getCycleStartDay());
  const [pinMode, setPinMode] = useState<'idle' | 'set' | 'disable'>('idle');

  useEffect(() => {
    let active = true;
    void Promise.all([
      loadPinRecord(),
      isBiometricSupported(),
      loadBiometricCredentialId(),
    ]).then(([pinRec, bioOk, bioId]) => {
      if (!active) return;
      setHasPin(pinRec !== null);
      setBiometricAvailable(bioOk);
      setHasBiometric(bioId !== null);
    });
    return () => {
      active = false;
    };
  }, []);
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinShakeCount, setPinShakeCount] = useState(0);
  const [isSavingPin, setIsSavingPin] = useState(false);
  const [generatedRecoveryPhrase, setGeneratedRecoveryPhrase] = useState<string | null>(null);
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  const [recFormOpen, setRecFormOpen] = useState(false);
  const [recTitle, setRecTitle] = useState('');
  const [recType, setRecType] = useState<'expense' | 'income'>('expense');
  const [recAmountDigits, setRecAmountDigits] = useState('');
  const [recCategoryId, setRecCategoryId] = useState('');
  const [recWalletId, setRecWalletId] = useState('');
  const [recFrequency, setRecFrequency] = useState<RecurringFrequency>('monthly');
  const [recNextDate, setRecNextDate] = useState(() => toLocalDateString());

  const today = toLocalDateString();
  const visibleCategories = filterCategoriesForTransaction(snapshot.categories, recType);
  const effectiveCategoryId =
    visibleCategories.some((c) => c.id === recCategoryId)
      ? recCategoryId
      : (visibleCategories[0]?.id ?? '');
  const effectiveWalletId =
    snapshot.wallets.some((w) => w.id === recWalletId)
      ? recWalletId
      : (snapshot.wallets[0]?.id ?? '');
  const effectiveSharedWalletId =
    snapshot.wallets.some((w) => w.id === sharedWalletId)
      ? sharedWalletId
      : (snapshot.wallets[0]?.id ?? '');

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
      recurring: snapshot.recurring,
      savingsGoals: snapshot.savingsGoals,
      bookmarks: snapshot.bookmarks,
      debts: snapshot.debts,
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
    if (file.size > MAX_UPLOAD_BYTES) {
      setPendingRestore(null);
      setErrorMessage('Ukuran file backup maksimal 5 MB.');
      return;
    }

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

  async function handleSavePinForm(e: React.FormEvent) {
    e.preventDefault();
    if (isSavingPin) return;
    setStatusMessage(null);
    setErrorMessage(null);
    setPinError(null);

    const existing = await loadPinRecord();
    if (existing) {
      if (!/^\d{6}$/.test(currentPinInput)) {
        setPinError(`PIN saat ini kurang panjang (${currentPinInput.length}/6 digit).`);
        setPinShakeCount((c) => c + 1);
        return;
      }
      const ok = await verifyPin(currentPinInput, existing);
      if (!ok) {
        setPinError('PIN saat ini salah.');
        setPinShakeCount((c) => c + 1);
        return;
      }
    }

    if (pinMode === 'disable') {
      await removePin();
      setHasPin(false);
      setHasBiometric(false);
      setGeneratedRecoveryPhrase(null);
      setPinMode('idle');
      setCurrentPinInput('');
      setPinError(null);
      setStatusMessage('Kunci PIN dinonaktifkan.');
      return;
    }

    if (!/^\d{6}$/.test(newPinInput)) {
      setPinError(`PIN baru kurang panjang (${newPinInput.length}/6 digit, wajib 6 digit).`);
      setPinShakeCount((c) => c + 1);
      return;
    }
    if (newPinInput !== confirmPinInput) {
      setPinError('PIN tidak sama. Pastikan kedua kolom PIN 6 digit cocok.');
      setPinShakeCount((c) => c + 1);
      return;
    }

    setIsSavingPin(true);
    try {
      const { recoveryPhrase } = await savePin(newPinInput);
      setHasPin(true);
      setPinMode('idle');
      setCurrentPinInput('');
      setNewPinInput('');
      setConfirmPinInput('');
      setPinError(null);
      if (recoveryPhrase) {
        setGeneratedRecoveryPhrase(recoveryPhrase);
        setCopiedRecovery(false);
      }
      setStatusMessage(
        recoveryPhrase
          ? 'Kunci PIN aktif. Simpan 12 kata Recovery Key di bawah di luar aplikasi!'
          : 'PIN berhasil diperbarui.',
      );
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Gagal menyimpan PIN');
      setPinShakeCount((c) => c + 1);
    } finally {
      setIsSavingPin(false);
    }
  }

  async function handleRotateRecoveryKey() {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const phrase = await generateNewRecoveryPhrase();
      setGeneratedRecoveryPhrase(phrase);
      setCopiedRecovery(false);
      setStatusMessage('Recovery Key baru dibuat. Kode lama tidak berlaku lagi.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal membuat Recovery Key baru');
    }
  }

  async function handleCopyRecoveryKey() {
    if (!generatedRecoveryPhrase) return;
    try {
      await navigator.clipboard?.writeText(generatedRecoveryPhrase);
      setCopiedRecovery(true);
    } catch {
      setErrorMessage('Salin manual 12 kata di atas jika clipboard diblokir.');
    }
  }

  async function handleToggleBiometric() {
    setStatusMessage(null);
    setErrorMessage(null);
    if (hasBiometric) {
      await removeBiometricCredentialId();
      setHasBiometric(false);
      setStatusMessage('Buka kunci biometrik dinonaktifkan.');
      return;
    }
    try {
      const credId = await registerLocalBiometricCredential();
      await saveBiometricCredentialId(credId);
      setHasBiometric(true);
      setStatusMessage('Biometrik perangkat (WebAuthn) aktif sebagai pelengkap PIN.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal mengaktifkan biometrik');
    }
  }

  async function handleAddRecurring(e: React.FormEvent) {
    e.preventDefault();
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const amount = parseRupiahDigits(recAmountDigits);
      await createRecurringRule({
        title: recTitle,
        type: recType,
        amount,
        categoryId: effectiveCategoryId,
        walletId: effectiveWalletId,
        frequency: recFrequency,
        nextDate: recNextDate,
      });
      setRecTitle('');
      setRecAmountDigits('');
      setRecFormOpen(false);
      setStatusMessage('Transaksi berulang berhasil ditambahkan.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menambah transaksi berulang');
    }
  }

  async function handleDeleteRecurring(id: string) {
    setStatusMessage(null);
    setErrorMessage(null);
    await deleteRecurringRule(id);
    setStatusMessage('Aturan transaksi berulang dihapus.');
  }

  async function handleShareWalletPack() {
    setStatusMessage(null);
    setErrorMessage(null);
    const wallet = snapshot.walletsById.get(effectiveSharedWalletId);
    if (!wallet) return;

    const json = serializeSharedWalletPack({
      sharedBy: sharedByName,
      wallet,
      categories: snapshot.categories,
      transactions: snapshot.transactions,
    });
    const safeSlug = wallet.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24) || 'dompet';
    const filename = `catatku-berbagi-${safeSlug}-${today}.json`;

    try {
      const file = new File([json], filename, { type: 'application/json' });
      if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: `Catatan Bersama — ${wallet.name}`,
          files: [file],
        });
        setStatusMessage(`Paket "${wallet.name}" dibagikan.`);
        return;
      }
    } catch {
      // Fall through to local file download if share cancelled or unsupported
    }

    downloadTextFile(json, filename, 'application/json;charset=utf-8');
    setStatusMessage(`Paket berbagi "${wallet.name}" diunduh. Kirim file ke pasangan/keluarga.`);
  }

  async function handleSelectSharedPack(e: React.ChangeEvent<HTMLInputElement>) {
    setStatusMessage(null);
    setErrorMessage(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setPendingSharedPack(null);
      setErrorMessage('Ukuran file paket berbagi maksimal 5 MB.');
      return;
    }

    try {
      const text = await file.text();
      setPendingSharedPack(parseSharedWalletPack(text));
    } catch (err) {
      setPendingSharedPack(null);
      setErrorMessage(err instanceof Error ? err.message : 'File paket berbagi tidak valid');
    }
  }

  async function handleConfirmMergeShared() {
    if (!pendingSharedPack) return;
    setErrorMessage(null);
    try {
      const result = await mergeSharedWalletPack(pendingSharedPack);
      setStatusMessage(
        `Digabung dari ${pendingSharedPack.sharedBy}: ${result.addedTransactions} transaksi baru (${result.skippedTransactions} sudah ada).`,
      );
      setPendingSharedPack(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menggabungkan paket berbagi');
    }
  }

  const livePinAlert =
    pinMode === 'set'
      ? newPinInput.length > 0 && newPinInput.length < 6
        ? `PIN baru kurang panjang (${newPinInput.length}/6 digit).`
        : confirmPinInput.length > 0 && newPinInput !== confirmPinInput
          ? 'PIN tidak sama dengan PIN baru.'
          : null
      : null;
  const displayedPinAlert = pinError ?? livePinAlert;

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

        <section className="space-y-2.5 border-t border-[var(--border)] pt-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Siklus Anggaran (Tanggal Gajian)
              </h3>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Tentukan tanggal mulai hitungan bulanan (1–28).
              </p>
            </div>
            <select
              aria-label="Tanggal mulai siklus anggaran"
              value={cycleDay}
              onChange={(e) => {
                const next = setCycleStartDay(Number.parseInt(e.target.value, 10));
                setCycleDay(next);
                setStatusMessage(`Siklus anggaran dimulai setiap tanggal ${next}.`);
              }}
              className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-xs font-semibold tabular-nums"
            >
              {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  Tgl {d}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="space-y-2.5 border-t border-[var(--border)] pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Keamanan Kunci PIN
            </h3>
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                hasPin
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'
              }`}
            >
              {hasPin ? 'Aktif' : 'Nonaktif'}
            </span>
          </div>

          {pinMode === 'idle' ? (
            <div className="space-y-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setStatusMessage(null);
                    setPinMode('set');
                  }}
                  className="pressable card-surface min-h-[44px] flex-1 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text)]"
                >
                  {hasPin ? 'Ubah PIN' : 'Aktifkan PIN 6 Digit'}
                </button>
                {hasPin && (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage(null);
                      setStatusMessage(null);
                      setPinMode('disable');
                    }}
                    className="pressable min-h-[44px] rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-sm font-medium text-[var(--danger)]"
                  >
                    Nonaktifkan
                  </button>
                )}
              </div>
              {hasPin && biometricAvailable && (
                <button
                  type="button"
                  onClick={() => void handleToggleBiometric()}
                  className="pressable card-surface min-h-[44px] w-full rounded-xl px-3 py-2 text-xs font-semibold text-[var(--accent)]"
                >
                  {hasBiometric
                    ? 'Nonaktifkan Biometrik (WebAuthn)'
                    : 'Aktifkan Biometrik Perangkat (WebAuthn)'}
                </button>
              )}
              {hasPin && (
                <button
                  type="button"
                  onClick={() => void handleRotateRecoveryKey()}
                  className="pressable card-surface min-h-[44px] w-full rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-secondary)]"
                >
                  Buat Ulang Recovery Key (12 Kata)
                </button>
              )}
              {generatedRecoveryPhrase && (
                <div className="rounded-xl border border-[var(--warning)] bg-[var(--warning-soft)] p-3 text-xs space-y-2.5">
                  <p className="font-semibold text-[var(--warning)]">
                    Simpan Recovery Key (12 Kata) di luar aplikasi!
                  </p>
                  <p className="text-[var(--text-secondary)]">
                    Jika lupa PIN, 12 kata ini dapat membuka brankas tanpa menghapus data.
                  </p>
                  <ol className="grid grid-cols-3 gap-1.5 rounded-lg bg-[var(--surface)] p-2 font-mono text-[11px] text-[var(--text)]">
                    {generatedRecoveryPhrase.split(' ').map((word, idx) => (
                      <li key={`${idx}-${word}`} className="truncate">
                        <span className="text-[var(--text-muted)]">{idx + 1}.</span> {word}
                      </li>
                    ))}
                  </ol>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyRecoveryKey()}
                      className="pressable min-h-[40px] flex-1 rounded-lg bg-[var(--accent)] px-3 font-semibold text-[var(--accent-text)]"
                    >
                      {copiedRecovery ? 'Tersalin!' : 'Salin 12 Kata'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setGeneratedRecoveryPhrase(null)}
                      className="pressable card-surface min-h-[40px] rounded-lg px-3 font-medium text-[var(--text)]"
                    >
                      Sudah Simpan
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <form
              key={pinShakeCount}
              onSubmit={handleSavePinForm}
              className={`space-y-2.5 ${pinShakeCount > 0 && pinError ? 'shake-error' : ''}`}
            >
              {hasPin && (
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={currentPinInput}
                  onChange={(e) => {
                    setPinError(null);
                    setCurrentPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                  }}
                  placeholder="PIN saat ini (6 digit)"
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm tabular-nums"
                />
              )}
              {pinMode === 'set' && (
                <>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={newPinInput}
                    onChange={(e) => {
                      setPinError(null);
                      setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                    }}
                    placeholder="PIN baru (6 digit)"
                    className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm tabular-nums"
                  />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={confirmPinInput}
                    onChange={(e) => {
                      setPinError(null);
                      setConfirmPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                    }}
                    placeholder="Ulangi PIN baru"
                    className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm tabular-nums"
                  />
                </>
              )}
              {displayedPinAlert && (
                <p
                  role="alert"
                  className="rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger)]"
                >
                  {displayedPinAlert}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={isSavingPin}
                  className="pressable min-h-[44px] flex-1 rounded-xl bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-text)] disabled:opacity-50"
                >
                  {isSavingPin
                    ? 'Menyimpan...'
                    : pinMode === 'disable'
                      ? 'Nonaktifkan PIN'
                      : 'Simpan PIN'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPinMode('idle');
                    setCurrentPinInput('');
                    setNewPinInput('');
                    setConfirmPinInput('');
                    setPinError(null);
                  }}
                  className="pressable card-surface min-h-[44px] rounded-xl px-3 text-sm font-medium text-[var(--text)]"
                >
                  Batal
                </button>
              </div>
            </form>
          )}
        </section>

        <section className="space-y-2.5 border-t border-[var(--border)] pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Transaksi Berulang ({snapshot.recurring.length})
            </h3>
            <button
              type="button"
              onClick={() => setRecFormOpen((prev) => !prev)}
              className="min-h-[36px] rounded-lg px-2.5 text-xs font-semibold text-[var(--accent)]"
            >
              {recFormOpen ? 'Tutup' : '+ Tambah'}
            </button>
          </div>

          {recFormOpen && (
            <form onSubmit={handleAddRecurring} className="space-y-2.5 rounded-xl bg-[var(--surface-muted)] p-3">
              <div className="grid grid-cols-2 gap-1.5">
                {(['expense', 'income'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setRecType(t)}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold ${
                      recType === t
                        ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                        : 'bg-[var(--surface)] text-[var(--text-muted)]'
                    }`}
                  >
                    {t === 'expense' ? 'Pengeluaran' : 'Pemasukan'}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={recTitle}
                onChange={(e) => setRecTitle(e.target.value)}
                placeholder="Nama (mis. Kos, Gaji, Internet)"
                className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm"
              />
              <input
                type="text"
                inputMode="numeric"
                value={recAmountDigits}
                onChange={(e) => setRecAmountDigits(e.target.value.replace(/\D/g, ''))}
                placeholder="Nominal Rupiah (mis. 1500000)"
                className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm tabular-nums"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={effectiveCategoryId}
                  onChange={(e) => setRecCategoryId(e.target.value)}
                  aria-label="Kategori berulang"
                  className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-xs"
                >
                  {visibleCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={effectiveWalletId}
                  onChange={(e) => setRecWalletId(e.target.value)}
                  aria-label="Dompet berulang"
                  className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-xs"
                >
                  {snapshot.wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={recFrequency}
                  onChange={(e) => setRecFrequency(e.target.value as RecurringFrequency)}
                  aria-label="Frekuensi berulang"
                  className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-xs"
                >
                  <option value="monthly">Bulanan</option>
                  <option value="weekly">Mingguan</option>
                  <option value="daily">Harian</option>
                </select>
                <input
                  type="date"
                  value={recNextDate}
                  onChange={(e) => setRecNextDate(e.target.value)}
                  aria-label="Tanggal jatuh tempo berikutnya"
                  className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-xs"
                />
              </div>
              <button
                type="submit"
                className="pressable w-full min-h-[44px] rounded-xl bg-[var(--accent)] text-sm font-semibold text-[var(--accent-text)]"
              >
                Simpan aturan berulang
              </button>
            </form>
          )}

          {snapshot.recurring.length > 0 && (
            <ul className="space-y-2">
              {snapshot.recurring.map((rule) => (
                <li
                  key={rule.id}
                  className="card-surface flex items-center justify-between gap-2 rounded-xl px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--text)]">{rule.title}</p>
                    <p className="tabular-nums text-xs text-[var(--text-muted)]">
                      {formatRupiah(rule.amount)} · {RECURRING_FREQUENCY_LABELS[rule.frequency]} ·{' '}
                      {formatDayLabel(rule.nextDate, today)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteRecurring(rule.id)}
                    className="min-h-[40px] rounded-lg px-2.5 text-xs font-medium text-[var(--danger)]"
                  >
                    Hapus
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-2.5 border-t border-[var(--border)] pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Catatan Bersama (Dompet Keluarga)
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Bagikan satu dompet sebagai file paket JSON ke pasangan/keluarga, atau gabungkan paket
            mereka tanpa menimpa dompet pribadimu.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={effectiveSharedWalletId}
              onChange={(e) => setSharedWalletId(e.target.value)}
              aria-label="Pilih dompet untuk dibagikan"
              className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-2.5 text-xs"
            >
              {snapshot.wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={sharedByName}
              onChange={(e) => setSharedByName(e.target.value)}
              placeholder="Nama kamu (opsional)"
              className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-2.5 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void handleShareWalletPack()}
              className="pressable card-surface min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold text-[var(--text)]"
            >
              Bagikan Paket
            </button>
            <button
              type="button"
              onClick={() => sharedInputRef.current?.click()}
              className="pressable card-surface min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold text-[var(--accent)]"
            >
              Impor Paket Pasangan
            </button>
          </div>
          <input
            ref={sharedInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleSelectSharedPack}
            className="hidden"
            aria-label="Pilih file paket Catatan Bersama"
          />

          {pendingSharedPack && (
            <div className="rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] p-3 text-xs space-y-2">
              <p className="font-medium text-[var(--accent)]">
                Gabungkan dompet &ldquo;{pendingSharedPack.wallet.name}&rdquo; dari{' '}
                {pendingSharedPack.sharedBy} ({pendingSharedPack.transactions.length} transaksi)?
                Data pribadimu tidak akan terhapus.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleConfirmMergeShared()}
                  className="pressable min-h-[40px] flex-1 rounded-lg bg-[var(--accent)] px-3 font-semibold text-[var(--accent-text)]"
                >
                  Gabungkan
                </button>
                <button
                  type="button"
                  onClick={() => setPendingSharedPack(null)}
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
