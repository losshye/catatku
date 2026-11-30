import { lazy, Suspense, useEffect, useState } from 'react';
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
import { HomeScreen } from './screens/HomeScreen';

const InputScreen = lazy(() =>
  import('./screens/InputScreen').then((m) => ({ default: m.InputScreen })),
);
const BudgetScreen = lazy(() =>
  import('./screens/BudgetScreen').then((m) => ({ default: m.BudgetScreen })),
);
const HistoryScreen = lazy(() =>
  import('./screens/HistoryScreen').then((m) => ({ default: m.HistoryScreen })),
);
const ReportScreen = lazy(() =>
  import('./screens/ReportScreen').then((m) => ({ default: m.ReportScreen })),
);

export function App() {
  const [screen, setScreen] = useState<ScreenKey>('home');
  const [historyCategoryFilter, setHistoryCategoryFilter] = useState<string>('');
  const [securityReady, setSecurityReady] = useState(false);
  const [pinRecord, setPinRecord] = useState<PinRecord | null>(null);
  const [vaultLocked, setVaultLocked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all([loadPinRecord(), hasEncryptedVault()]).then(([record, hasVault]) => {
      if (!active) return;
      const needsLock = record !== null || hasVault;
      setPinRecord(record);
      setVaultLocked(needsLock);
      setUnlocked(!needsLock);
      setSecurityReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!securityReady) {
    return <div className="min-h-dvh bg-[var(--bg)]" />;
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
        {screen !== 'home' && (
          <Suspense fallback={<p className="py-8 text-center text-sm text-[var(--text-muted)]">Memuat...</p>}>
            {screen === 'input' && <InputScreen />}
            {screen === 'budget' && <BudgetScreen />}
            {screen === 'history' && (
              <HistoryScreen key={historyCategoryFilter} initialCategoryId={historyCategoryFilter} />
            )}
            {screen === 'report' && <ReportScreen />}
          </Suspense>
        )}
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
