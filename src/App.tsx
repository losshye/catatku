import { useState } from 'react';
import { BottomNav } from './components/BottomNav';
import type { ScreenKey } from './domain/types';
import { BudgetScreen } from './screens/BudgetScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { InputScreen } from './screens/InputScreen';

export function App() {
  const [screen, setScreen] = useState<ScreenKey>('home');

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
      <main className="mx-auto max-w-md px-4 pt-4 pb-24">
        {screen === 'home' && <HomeScreen />}
        {screen === 'input' && <InputScreen />}
        {screen === 'budget' && <BudgetScreen />}
        {screen === 'history' && <HistoryScreen />}
      </main>
      <BottomNav active={screen} onSelect={setScreen} />
    </div>
  );
}

export default App;
