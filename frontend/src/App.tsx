import { useCallback, useEffect, useState } from 'react';
import type { Book, PageItem, SyncState } from './types';
import { getLocalCatalog, getSavedDrawingIds, requestPersistentStorage } from './storage/db';
import { ensurePageCached, syncBookPages, syncBooks } from './storage/sync';
import { HomeView } from './components/HomeView';
import { ColouringWorkspace } from './components/ColouringWorkspace';
import { LegalModal } from './components/LegalModal';

export function App() {
  const [books, setBooks] = useState<Book[]>([]);
  const [activeBook, setActiveBook] = useState<Book | null>(null);
  const [bookPages, setBookPages] = useState<PageItem[]>([]);
  const [loadingPages, setLoadingPages] = useState(false);
  const [savedDrawingIds, setSavedDrawingIds] = useState<Set<string>>(new Set());
  const [activePage, setActivePage] = useState<PageItem | null>(null);
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [newCount, setNewCount] = useState(0);
  const [showLegal, setShowLegal] = useState(false);

  const runBookSync = useCallback(async () => {
    setSyncState('syncing');
    const result = await syncBooks();
    setBooks(result.books);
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
    // 1. Hydrate books immediately from IndexedDB (zero-wait offline boot)
    Promise.all([getLocalCatalog(), getSavedDrawingIds()]).then(([local, saved]) => {
      setSavedDrawingIds(saved);
      if (local.books.length > 0) setBooks(local.books);
    });

    // 2. Request persistent storage to help protect drawings from Safari/browser eviction
    void requestPersistentStorage();

    // 3. Sync lightweight 50-book index
    void runBookSync();

    // 4. Re-sync on reconnect or return to foreground
    const onOnline = () => void runBookSync();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void runBookSync();
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [runBookSync]);

  const handleSelectBook = useCallback(async (book: Book | null) => {
    setActiveBook(book);
    if (!book) {
      setBookPages([]);
      return;
    }
    setLoadingPages(true);
    try {
      const pages = await syncBookPages(book.id);
      setBookPages(pages);
    } finally {
      setLoadingPages(false);
    }
  }, []);

  const handleSelectPage = useCallback((page: PageItem) => {
    void ensurePageCached(page);
    setActivePage(page);
  }, []);

  const handleProgressSaved = useCallback((pageId: string) => {
    setSavedDrawingIds((prev) => {
      if (prev.has(pageId)) return prev;
      const next = new Set(prev);
      next.add(pageId);
      return next;
    });
  }, []);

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
        activeBook={activeBook}
        bookPages={bookPages}
        loadingPages={loadingPages}
        savedDrawingIds={savedDrawingIds}
        syncState={syncState}
        newCount={newCount}
        onSelectBook={(b) => void handleSelectBook(b)}
        onSelectPage={handleSelectPage}
        onManualSync={() => void runBookSync()}
        onOpenLegal={() => setShowLegal(true)}
      />
      {showLegal && <LegalModal onClose={() => setShowLegal(false)} />}
    </>
  );
}

export default App;
