import { useEffect, useState } from 'react';
import {
  loadBiometricCredentialId,
  loadPinLockout,
  recordFailedPinAttempt,
  resetAllLocalData,
  verifyAndUnlockWithPin,
} from '../db/security.repo';
import { verifyLocalBiometricCredential } from '../domain/biometric';
import type { PinRecord } from '../domain/pin';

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
  const [lockUntil, setLockUntil] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const lockoutRemainingSec = Math.max(0, Math.ceil((lockUntil - nowMs) / 1000));
  const isLockedOut = lockoutRemainingSec > 0;

  useEffect(() => {
    let active = true;
    void Promise.all([loadBiometricCredentialId(), loadPinLockout()]).then(([id, lockout]) => {
      if (!active) return;
      setBiometricId(id);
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
            setLockUntil(lockout.lockUntil);
            setError('Terlalu banyak percobaan salah. Tunggu 30 detik.');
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
          <h1 className="text-xl font-semibold">Masukkan PIN</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Masukkan 6 digit PIN untuk membuka brankas catatan keuanganmu.
          </p>
        </div>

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

        <div className="pt-2 space-y-2">
          {biometricId && (
            <button
              type="button"
              disabled={isVerifying || isLockedOut}
              onClick={() => void handleBiometricUnlock()}
              className="pressable min-h-[44px] w-full rounded-xl bg-[var(--accent-soft)] px-4 text-xs font-semibold text-[var(--accent)] disabled:opacity-50"
            >
              Buka dengan Biometrik
            </button>
          )}
          {confirmResetStep === 0 ? (
            <button
              type="button"
              onClick={() => setConfirmResetStep(1)}
              className="min-h-[44px] text-xs text-[var(--text-muted)] underline"
            >
              Lupa PIN? Hapus semua data lokal
            </button>
          ) : (
            <div className="rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] p-3 text-left text-xs space-y-2">
              <p className="font-medium text-[var(--danger)]">
                Data terenkripsi tidak dapat dipulihkan tanpa PIN. Melanjutkan akan menghapus seluruh
                transaksi, dompet, dan anggaran di perangkat ini.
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
