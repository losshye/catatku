import { lazy, Suspense, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { PinLockScreen } from './components/PinLockScreen';
import { getPinRecord } from './db/security.repo';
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
  const [pinRecord, setPinRecord] = useState<PinRecord | null>(() => getPinRecord());
  const [unlocked, setUnlocked] = useState<boolean>(() => getPinRecord() === null);

  if (pinRecord && !unlocked) {
    return (
      <PinLockScreen
        record={pinRecord}
        onUnlocked={() => setUnlocked(true)}
        onResetComplete={() => {
          setPinRecord(null);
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
      <main className="mx-auto max-w-md px-4 pt-4 pb-24">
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
    </div>
  );
}

export default App;
