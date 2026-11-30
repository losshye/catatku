import { useEffect, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { PinLockScreen } from './components/PinLockScreen';
import { loadPinRecord } from './db/security.repo';
import { hasEncryptedVault } from './db/vault';
import {
  DEV_DATA_CHANGED_EVENT,
  type DevDatasetMode,
  getDevDatasetMode,
  setDevDatasetMode,
} from './dev/worstCaseLedger';
import type { PinRecord } from './domain/pin';
import type { ScreenKey } from './domain/types';
import { BudgetScreen } from './screens/BudgetScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { InputScreen } from './screens/InputScreen';
import { ReportScreen } from './screens/ReportScreen';

export function App() {
  const [screen, setScreen] = useState<ScreenKey>('home');
  const [historyCategoryFilter, setHistoryCategoryFilter] = useState<string>('');
  const [securityReady, setSecurityReady] = useState(false);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [startupAttempt, setStartupAttempt] = useState(0);
  const [pinRecord, setPinRecord] = useState<PinRecord | null>(null);
  const [vaultLocked, setVaultLocked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    let active = true;
    setStartupError(null);
    void Promise.all([loadPinRecord(), hasEncryptedVault()])
      .then(([record, hasVault]) => {
        if (!active) return;
        const needsLock = record !== null || hasVault;
        setPinRecord(record);
        setVaultLocked(needsLock);
        setUnlocked(!needsLock);
        setSecurityReady(true);
      })
      .catch(() => {
        if (!active) return;
        setStartupError('Gagal membuka penyimpanan lokal browser.');
        setSecurityReady(true);
      });
    return () => {
      active = false;
    };
  }, [startupAttempt]);

  if (!securityReady) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg)] text-sm text-[var(--text-muted)]">
        Memuat Catatku...
      </div>
    );
  }

  if (startupError) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg)] px-4 text-[var(--text)]">
        <div
          role="alert"
          className="card-elevated w-full max-w-sm space-y-4 rounded-2xl p-5 text-center"
        >
          <div className="space-y-1">
            <h1 className="text-base font-semibold">Tidak bisa membuka data lokal</h1>
            <p className="text-xs text-[var(--text-muted)]">{startupError}</p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                setSecurityReady(false);
                setStartupAttempt((n) => n + 1);
              }}
              className="pressable min-h-[44px] w-full rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)]"
            >
              Coba Lagi
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="pressable card-surface min-h-[44px] w-full rounded-xl px-4 text-sm font-medium text-[var(--text)]"
            >
              Muat Ulang
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (vaultLocked && !unlocked) {
    return (
      <PinLockScreen
        record={pinRecord}
        onUnlocked={() => setUnlocked(true)}
        onResetComplete={() => {
          setPinRecord(null);
          setVaultLocked(false);
          setUnlocked(true);
        }}
      />
    );
  }

  function handleSelectScreen(next: ScreenKey) {
    if (next !== 'history') {
      setHistoryCategoryFilter('');
    }
    setScreen(next);
  }

  function handleOpenCategoryHistory(categoryId: string) {
    setHistoryCategoryFilter(categoryId);
    setScreen('history');
  }

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
      <main className="mx-auto max-w-md px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))]">
        {screen === 'home' && (
          <HomeScreen onOpenCategoryHistory={handleOpenCategoryHistory} />
        )}
        {screen === 'input' && <InputScreen />}
        {screen === 'budget' && <BudgetScreen />}
        {screen === 'history' && (
          <HistoryScreen key={historyCategoryFilter} initialCategoryId={historyCategoryFilter} />
        )}
        {screen === 'report' && <ReportScreen />}
      </main>
      <BottomNav active={screen} onSelect={handleSelectScreen} />
      {import.meta.env.DEV && <DevDataToggle />}
    </div>
  );
}

const DEV_MODES: Array<{ key: DevDatasetMode; label: string }> = [
  { key: 'demo', label: 'Demo' },
  { key: 'worst', label: 'Worst' },
  { key: 'empty', label: 'Empty' },
  { key: 'one', label: 'One' },
  { key: 'many', label: '1k' },
];

function DevDataToggle() {
  const [mode, setMode] = useState<DevDatasetMode>(() => getDevDatasetMode());
  useEffect(() => {
    const sync = () => setMode(getDevDatasetMode());
    window.addEventListener(DEV_DATA_CHANGED_EVENT, sync);
    return () => window.removeEventListener(DEV_DATA_CHANGED_EVENT, sync);
  }, []);

  return (
    <div
      role="group"
      aria-label="Dev dataset toggle"
      style={{
        position: 'fixed',
        bottom: '76px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 40,
        display: 'flex',
        gap: '2px',
        padding: '3px',
        borderRadius: '9999px',
        backgroundColor: 'rgba(24, 24, 27, 0.85)',
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
      }}
    >
      {DEV_MODES.map((m) => (
        <button
          key={m.key}
          type="button"
          onClick={() => setDevDatasetMode(m.key)}
          style={{
            padding: '4px 9px',
            borderRadius: '9999px',
            border: 'none',
            backgroundColor: mode === m.key ? '#ffffff' : 'transparent',
            color: mode === m.key ? '#18181b' : '#e4e4e7',
            fontWeight: mode === m.key ? 600 : 500,
            transition: 'none',
          }}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}

export default App;
