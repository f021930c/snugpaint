import { getDB } from './db';

const VERSION_STORAGE_KEY = 'snugpaint_app_version';
const RELOAD_GUARD_KEY = 'snugpaint_reloaded_for';

/**
 * Automatically clears stale browser Cache Storage, Service Worker caches,
 * and cached catalog/artwork blobs whenever a new app version or redesign is deployed.
 * NEVER touches the `drawings` store so children's coloured artwork is always preserved!
 */
export async function clearAppCachesPreservingDrawings(): Promise<void> {
  // 1. Clear all browser Cache Storage buckets (Workbox, runtime assets, HTML)
  if (typeof caches !== 'undefined') {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  }

  // 2. Clear only catalog & artwork asset caches in IndexedDB (preserve `drawings`!)
  try {
    const db = await getDB();
    const tx = db.transaction(['books', 'pages', 'assets'], 'readwrite');
    await Promise.all([
      tx.objectStore('books').clear(),
      tx.objectStore('pages').clear(),
      tx.objectStore('assets').clear(),
    ]);
    await tx.done;
  } catch {
    // Ignore if DB not initialized yet
  }

  // 3. Unregister stale Service Workers so updated routing/denylist rules take effect immediately
  if ('serviceWorker' in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    } catch {
      // Ignore offline SW unregister failure
    }
  }
}

/**
 * Runs on app startup:
 * - If bundled `__APP_VERSION__` differs from last stored version -> auto-clears stale caches.
 * - If online and `/api/version` reports a newer server build -> auto-clears caches & reloads once.
 */
export async function checkAndClearStaleCache(): Promise<void> {
  const currentVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.6';
  const storedVersion = localStorage.getItem(VERSION_STORAGE_KEY);

  if (storedVersion && storedVersion !== currentVersion) {
    await clearAppCachesPreservingDrawings();
  }
  localStorage.setItem(VERSION_STORAGE_KEY, currentVersion);

  if (!navigator.onLine) return;

  try {
    const res = await fetch('/api/version', { cache: 'no-store' });
    if (!res.ok) return;
    const data = (await res.json()) as { version?: string };
    const serverVersion = data.version?.trim();
    if (serverVersion && serverVersion !== currentVersion) {
      const alreadyReloadedFor = sessionStorage.getItem(RELOAD_GUARD_KEY);
      if (alreadyReloadedFor !== serverVersion) {
        sessionStorage.setItem(RELOAD_GUARD_KEY, serverVersion);
        await clearAppCachesPreservingDrawings();
        window.location.reload();
      }
    }
  } catch {
    // Offline or server unreachable — keep working from local cache seamlessly
  }
}
