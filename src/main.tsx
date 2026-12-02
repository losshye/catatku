import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { seedInitialData } from './db/database';
import { initCatatkuWasm } from './wasm/catatkuWasm';

void initCatatkuWasm();

void seedInitialData().catch(() => {
  // Startup error handling is surfaced by App if IndexedDB is unavailable
});

if (typeof window !== 'undefined') {
  const PRELOAD_RELOAD_KEY = 'catatku:preload-reloaded';
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    try {
      if (!window.sessionStorage.getItem(PRELOAD_RELOAD_KEY)) {
        window.sessionStorage.setItem(PRELOAD_RELOAD_KEY, '1');
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  });
}

if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
  navigator.storage.persist().catch(() => {
    // Ignore storage persistence denial in unsupported browsers
  });
}

if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointerdown',
    (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const button = target.closest('button:not(:disabled)');
      if (!(button instanceof HTMLElement)) return;

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(10);
      }
    },
    { passive: true },
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
);
