import { useEffect, useState } from 'react';
import {
  loadBiometricCredentialId,
  loadPinLockout,
  recordFailedPinAttempt,
  recoverPinWithPhrase,
  resetAllLocalData,
  verifyAndUnlockWithPin,
} from '../db/security.repo';
import { getActiveVaultKey, hasEncryptedVault, hasRecoveryKeyConfigured } from '../db/vault';
import { verifyLocalBiometricCredential } from '../domain/biometric';
import type { PinRecord } from '../domain/pin';
import { validateRecoveryPhrase } from '../domain/recoveryPhrase';

interface PinLockScreenProps {
  record: PinRecord | null;
  onUnlocked: () => void;
  onResetComplete: () => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function PinLockScreen({ record, onUnlocked, onResetComplete }: PinLockScreenProps) {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [confirmResetStep, setConfirmResetStep] = useState(0);
  const [shakeCount, setShakeCount] = useState(0);
  const [biometricId, setBiometricId] = useState<string | null>(null);
  const [hasRecoveryKey, setHasRecoveryKey] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [phraseInput, setPhraseInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [lockUntil, setLockUntil] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const lockoutRemainingSec = Math.max(0, Math.ceil((lockUntil - nowMs) / 1000));
  const isLockedOut = lockoutRemainingSec > 0;

  useEffect(() => {
    let active = true;
    void Promise.all([
      loadBiometricCredentialId(),
      loadPinLockout(),
      hasRecoveryKeyConfigured(),
    ]).then(([id, lockout, hasRecovery]) => {
      if (!active) return;
      setBiometricId(id);
      setHasRecoveryKey(hasRecovery);
      if (lockout.lockUntil > Date.now()) {
        setLockUntil(lockout.lockUntil);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (lockUntil <= Date.now()) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= lockUntil) {
        setLockUntil(0);
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [lockUntil]);

  async function handleBiometricUnlock() {
    if (!biometricId || isVerifying || isLockedOut) return;
    setIsVerifying(true);
    setError(null);
    try {
      const result = await verifyLocalBiometricCredential(biometricId);
      if (result.ok) {
        if ((await hasEncryptedVault()) && !getActiveVaultKey()) {
          setError('Masukkan PIN 6 digit untuk membuka enkripsi brankas.');
          setShakeCount((c) => c + 1);
          return;
        }
        onUnlocked();
      } else if (!result.cancelled) {
        setError('Verifikasi biometrik gagal. Gunakan PIN 6 digit.');
        setShakeCount((c) => c + 1);
      }
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleDigit(ch: string) {
    if (isVerifying || isLockedOut || digits.length >= 6) return;
    setError(null);
    const next = digits + ch;
    setDigits(next);

    if (next.length === 6) {
      setIsVerifying(true);
      try {
        const ok = await verifyAndUnlockWithPin(next, record);
        if (ok) {
          onUnlocked();
        } else {
          const lockout = await recordFailedPinAttempt();
          setNowMs(Date.now());
          if (lockout.lockUntil > Date.now()) {
            const waitSec = Math.max(1, Math.ceil((lockout.lockUntil - Date.now()) / 1000));
            setLockUntil(lockout.lockUntil);
            setError(`Terlalu banyak percobaan salah. Tunggu ${waitSec} detik.`);
          } else {
            setError('PIN salah. Silakan coba lagi.');
          }
          setShakeCount((c) => c + 1);
          setDigits('');
        }
      } finally {
        setIsVerifying(false);
      }
    }
  }

  function handleBackspace() {
    if (isVerifying || isLockedOut) return;
    setError(null);
    setDigits((prev) => prev.slice(0, -1));
  }

  function handleClear() {
    if (isVerifying || isLockedOut) return;
    setError(null);
    setDigits('');
  }

  async function handleRecoverSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isVerifying || isLockedOut) return;
    setError(null);

    if (!validateRecoveryPhrase(phraseInput)) {
      setError('Recovery Key harus berisi tepat 12 kata yang valid.');
      setShakeCount((c) => c + 1);
      return;
    }
    if (!/^\d{6}$/.test(newPinInput)) {
      setError(`PIN baru kurang panjang (${newPinInput.length}/6 digit).`);
      setShakeCount((c) => c + 1);
      return;
    }
    if (newPinInput !== confirmPinInput) {
      setError('PIN tidak sama. Pastikan kedua PIN 6 digit cocok.');
      setShakeCount((c) => c + 1);
      return;
    }

    setIsVerifying(true);
    try {
      const nextRecord = await recoverPinWithPhrase(phraseInput, newPinInput);
      if (nextRecord) {
        onUnlocked();
      } else {
        const lockout = await recordFailedPinAttempt();
        setNowMs(Date.now());
        if (lockout.lockUntil > Date.now()) {
          setLockUntil(lockout.lockUntil);
          setError('Terlalu banyak percobaan salah. Tunggu 30 detik.');
        } else {
          setError('Recovery Key salah atau tidak cocok.');
        }
        setShakeCount((c) => c + 1);
      }
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleConfirmReset() {
    if (confirmResetStep === 0) {
      setConfirmResetStep(1);
      return;
    }
    await resetAllLocalData();
    onResetComplete();
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[var(--bg)] px-6 py-8 text-[var(--text)]">
      <div className="w-full max-w-xs space-y-6 text-center">
        <div className="space-y-1">
          <p className="text-xs font-semibold tracking-tight text-[var(--accent)]">Catatku</p>
          <h1 className="text-xl font-semibold">
            {recoveryMode ? 'Pulihkan Brankas' : 'Masukkan PIN'}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            {recoveryMode
              ? 'Masukkan 12 kata Recovery Key untuk membuka brankas dan mengatur PIN baru.'
              : 'Masukkan 6 digit PIN untuk membuka brankas catatan keuanganmu.'}
          </p>
        </div>

        {recoveryMode ? (
          <form
            key={shakeCount}
            onSubmit={(e) => void handleRecoverSubmit(e)}
            className={`space-y-3 text-left ${shakeCount > 0 && error ? 'shake-error' : ''}`}
          >
            <textarea
              rows={3}
              value={phraseInput}
              onChange={(e) => {
                setError(null);
                setPhraseInput(e.target.value);
              }}
              placeholder="Masukkan 12 kata Recovery Key dipisahkan spasi..."
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-3 text-xs leading-relaxed"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={newPinInput}
              onChange={(e) => {
                setError(null);
                setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
              }}
              placeholder="PIN baru (6 digit)"
              className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm tabular-nums"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={confirmPinInput}
              onChange={(e) => {
                setError(null);
                setConfirmPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
              }}
              placeholder="Ulangi PIN baru"
              className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm tabular-nums"
            />

            {(error || isLockedOut) && (
              <p role="alert" className="text-xs font-medium text-[var(--danger)]">
                {isLockedOut
                  ? `Terlalu banyak percobaan salah. Coba lagi dalam ${lockoutRemainingSec} detik.`
                  : error}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={isVerifying || isLockedOut}
                className="pressable min-h-[44px] flex-1 rounded-xl bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-text)] disabled:opacity-50"
              >
                {isVerifying ? 'Memulihkan...' : 'Pulihkan & Simpan PIN'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecoveryMode(false);
                  setError(null);
                }}
                className="pressable card-surface min-h-[44px] rounded-xl px-3 text-sm font-medium text-[var(--text)]"
              >
                Kembali
              </button>
            </div>
          </form>
        ) : (
          <>
            <div
              key={shakeCount}
              className={`flex justify-center gap-3 ${shakeCount > 0 && error ? 'shake-error' : ''}`}
              aria-label={`PIN terisi ${digits.length} dari 6 digit`}
            >
              {Array.from({ length: 6 }, (_, idx) => (
                <span
                  key={idx}
                  className={`h-3.5 w-3.5 rounded-full border transition-colors ${
                    idx < digits.length
                      ? 'border-[var(--accent)] bg-[var(--accent)]'
                      : 'border-[var(--border-strong)] bg-transparent'
                  }`}
                />
              ))}
            </div>

            {(error || isLockedOut) && (
              <p role="alert" className="text-xs font-medium text-[var(--danger)]">
                {isLockedOut
                  ? `Terlalu banyak percobaan salah. Coba lagi dalam ${lockoutRemainingSec} detik.`
                  : error}
              </p>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              {KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={isVerifying || isLockedOut}
                  onClick={() => handleDigit(key)}
                  className="pressable card-surface min-h-[56px] rounded-2xl text-xl font-semibold tabular-nums disabled:opacity-50"
                >
                  {key}
                </button>
              ))}
              <button
                type="button"
                disabled={isVerifying || isLockedOut}
                onClick={handleClear}
                className="pressable card-surface min-h-[56px] rounded-2xl text-xs font-medium text-[var(--text-muted)] disabled:opacity-50"
              >
                Hapus
              </button>
              <button
                type="button"
                disabled={isVerifying || isLockedOut}
                onClick={() => handleDigit('0')}
                className="pressable card-surface min-h-[56px] rounded-2xl text-xl font-semibold tabular-nums disabled:opacity-50"
              >
                0
              </button>
              <button
                type="button"
                disabled={isVerifying || isLockedOut}
                onClick={handleBackspace}
                aria-label="Hapus 1 digit"
                className="pressable card-surface min-h-[56px] rounded-2xl text-base font-medium text-[var(--text-muted)] disabled:opacity-50"
              >
                ⌫
              </button>
            </div>
          </>
        )}

        <div className="pt-2 space-y-2">
          {!recoveryMode && biometricId && (
            <button
              type="button"
              disabled={isVerifying || isLockedOut}
              onClick={() => void handleBiometricUnlock()}
              className="pressable min-h-[44px] w-full rounded-xl bg-[var(--accent-soft)] px-4 text-xs font-semibold text-[var(--accent)] disabled:opacity-50"
            >
              Buka dengan Biometrik
            </button>
          )}
          {!recoveryMode && hasRecoveryKey && (
            <button
              type="button"
              onClick={() => {
                setRecoveryMode(true);
                setError(null);
              }}
              className="min-h-[40px] w-full text-xs font-medium text-[var(--accent)] underline"
            >
              Lupa PIN? Pulihkan dengan 12 Kata
            </button>
          )}
          {confirmResetStep === 0 ? (
            <button
              type="button"
              onClick={() => setConfirmResetStep(1)}
              className="min-h-[40px] text-xs text-[var(--text-muted)] underline"
            >
              Hapus semua data lokal
            </button>
          ) : (
            <div className="rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] p-3 text-left text-xs space-y-2">
              <p className="font-medium text-[var(--danger)]">
                Data terenkripsi tidak dapat dipulihkan tanpa PIN atau 12 kata Recovery Key.
                Melanjutkan akan menghapus seluruh transaksi, dompet, dan anggaran di perangkat ini.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="pressable min-h-[40px] flex-1 rounded-lg bg-[var(--danger)] px-3 font-semibold text-white"
                >
                  Hapus & Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetStep(0)}
                  className="pressable card-surface min-h-[40px] rounded-lg px-3 font-medium text-[var(--text)]"
                >
                  Batal
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
