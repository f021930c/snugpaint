import { useCallback, useEffect, useState } from 'react';
import type { Book, PageItem, SyncState } from './types';
import { getLocalCatalog, getSavedDrawingIds, requestPersistentStorage } from './storage/db';
import { syncCatalog } from './storage/sync';
import { HomeView } from './components/HomeView';
import { ColouringWorkspace } from './components/ColouringWorkspace';
import { LegalModal } from './components/LegalModal';
import { AdminPage } from './components/AdminPage';

export function App() {
  const [books, setBooks] = useState<Book[]>([]);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [savedDrawingIds, setSavedDrawingIds] = useState<Set<string>>(new Set());
  const [activePage, setActivePage] = useState<PageItem | null>(null);
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [newCount, setNewCount] = useState(0);
  const [showLegal, setShowLegal] = useState(false);
  const [showAdmin, setShowAdmin] = useState(() => window.location.pathname.startsWith('/admin'));

  const runSync = useCallback(async () => {
    setSyncState('syncing');
    const result = await syncCatalog();
    setBooks(result.books);
    setPages(result.pages);
    if (!result.online) {
      setSyncState('offline');
    } else if (result.addedCount > 0) {
      setNewCount(result.addedCount);
      setSyncState('updated');
    } else {
      setSyncState('synced');
    }
  }, []);

  useEffect(() => {
    // 1. Immediately hydrate from local IndexedDB (zero-wait offline-first boot!)
    Promise.all([getLocalCatalog(), getSavedDrawingIds()]).then(([local, saved]) => {
      setSavedDrawingIds(saved);
      if (local.books.length > 0) setBooks(local.books);
      if (local.pages.length > 0) {
        setPages(local.pages.filter((p) => !p.withdrawn || saved.has(p.id)));
      }
    });

    // 2. Request persistent storage to help protect kids' drawings from browser eviction
    void requestPersistentStorage();

    // 3. Run initial sync
    void runSync();

    // 4. Sync when connectivity returns or app returns to foreground (iOS/Safari-safe!)
    const onOnline = () => void runSync();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void runSync();
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [runSync]);

  const handleProgressSaved = useCallback((pageId: string) => {
    setSavedDrawingIds((prev) => {
      if (prev.has(pageId)) return prev;
      const next = new Set(prev);
      next.add(pageId);
      return next;
    });
  }, []);

  if (showAdmin) {
    return (
      <AdminPage
        onBack={() => {
          setShowAdmin(false);
          window.history.replaceState(null, '', '/');
        }}
        onCatalogChanged={() => void runSync()}
      />
    );
  }

  if (activePage) {
    return (
      <ColouringWorkspace
        page={activePage}
        onBack={() => setActivePage(null)}
        onProgressSaved={handleProgressSaved}
      />
    );
  }

  return (
    <>
      <HomeView
        books={books}
        pages={pages}
        savedDrawingIds={savedDrawingIds}
        syncState={syncState}
        newCount={newCount}
        onSelectPage={setActivePage}
        onManualSync={() => void runSync()}
        onOpenLegal={() => setShowLegal(true)}
        onOpenAdmin={() => {
          setShowAdmin(true);
          window.history.replaceState(null, '', '/admin');
        }}
      />
      {showLegal && <LegalModal onClose={() => setShowLegal(false)} />}
    </>
  );
}

export default App;
