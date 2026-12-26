import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { checkAndClearStaleCache } from './storage/cacheBust';
import type { BeforeInstallPromptEvent } from './global';
import './index.css';

// Capture beforeinstallprompt immediately on boot so HomeView never misses Chrome/Edge's install event
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__snugInstallPrompt = e as BeforeInstallPromptEvent;
});

// Register Service Worker for offline shell; auto-clear stale caches on version/redesign changes
registerSW({
  immediate: true,
});

// Mount React immediately for fast FCP/LCP; check for stale caches lazily after initial paint
window.setTimeout(() => {
  void checkAndClearStaleCache();
}, 2000);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
