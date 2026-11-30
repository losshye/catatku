import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { seedInitialData } from './db/database';

void seedInitialData();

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

      if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        button.classList.remove('btn-tactile-pop');
        void button.offsetWidth;
        button.classList.add('btn-tactile-pop');
      }

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(10);
      }
    },
    { passive: true },
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
