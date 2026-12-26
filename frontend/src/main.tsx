import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { checkAndClearStaleCache } from './storage/cacheBust';
import './index.css';

// Capture beforeinstallprompt immediately on boot so HomeView never misses Chrome/Edge's install event
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  (window as unknown as { __snugInstallPrompt?: Event }).__snugInstallPrompt = e;
});

// Register Service Worker for offline shell; auto-clear stale caches on version/redesign changes
registerSW({
  immediate: true,
});

void checkAndClearStaleCache().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
