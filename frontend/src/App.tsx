import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { Book, PageItem, SavedArtItem, SyncState } from './types';
import { getLocalCatalog, getSavedDrawingIds, getSavedDrawingsMeta, requestPersistentStorage } from './storage/db';
import { ensurePageCached, syncBookPages, syncBooks } from './storage/sync';
import { HomeView } from './components/HomeView';
import { SnugPaintLoader } from './components/SnugPaintLoader';
import type { LegalTab } from './components/LegalModal';

const ColouringWorkspace = lazy(() =>
  import('./components/ColouringWorkspace').then((m) => ({ default: m.ColouringWorkspace })),
);
const LegalModal = lazy(() =>
  import('./components/LegalModal').then((m) => ({ default: m.LegalModal })),
);
const ParentGateModal = lazy(() =>
  import('./components/ParentGateModal').then((m) => ({ default: m.ParentGateModal })),
);
const ParentsHubModal = lazy(() =>
  import('./components/ParentsHubModal').then((m) => ({ default: m.ParentsHubModal })),
);
const CookieConsentModal = lazy(() =>
  import('./components/CookieConsentModal').then((m) => ({ default: m.CookieConsentModal })),
);

const COOKIE_CONSENT_KEY = 'snugpaint_parent_cookie_consent_v1';
function hasParentCookieConsent(): boolean {
  try {
    return localStorage.getItem(COOKIE_CONSENT_KEY) === 'accepted';
  } catch {
    return false;
  }
}
function saveParentCookieConsent(): void {
  try {
    localStorage.setItem(COOKIE_CONSENT_KEY, 'accepted');
  } catch {
    // Ignore private-mode storage restrictions
  }
}

function parseLegalRoute(pathname: string): LegalTab | null {
  const clean = pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (clean === 'privacy') return 'privacy';
  if (clean === 'terms') return 'terms';
  if (clean === 'cookies') return 'data';
  return null;
}

function parseRoute(pathname: string): { bookId: string | null; pageId: string | null } {
  const parts = pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  if (parts[0] === 'category' && parts[1]) {
    return {
      bookId: decodeURIComponent(parts[1]),
      pageId: parts[2] ? decodeURIComponent(parts[2]) : null,
    };
  }
  return { bookId: null, pageId: null };
}

function updateSeoHead(title: string, description: string, canonicalPath: string) {
  document.title = title;
  let metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute('content', description);
  let canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) canonical.setAttribute('href', `https://colouring.faleiro.uk${canonicalPath}`);
}

export function App() {
  const [books, setBooks] = useState<Book[]>([]);
  const [allLocalPages, setAllLocalPages] = useState<PageItem[]>([]);
  const [activeBook, setActiveBook] = useState<Book | null>(null);
  const [bookPages, setBookPages] = useState<PageItem[]>([]);
  const [loadingPages, setLoadingPages] = useState(false);
  const [savedDrawingIds, setSavedDrawingIds] = useState<Set<string>>(new Set());
  const [savedArtItems, setSavedArtItems] = useState<SavedArtItem[]>([]);
  const [progressVersion, setProgressVersion] = useState(0);
  const [activePage, setActivePage] = useState<PageItem | null>(null);
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [newCount, setNewCount] = useState(0);
  const [syncNotice, setSyncNotice] = useState<{
    tone: 'new' | 'uptodate' | 'offline';
    message: string;
    id: number;
  } | null>(null);
  const [showLegal, setShowLegal] = useState(() => parseLegalRoute(window.location.pathname) !== null);
  const [legalInitialTab, setLegalInitialTab] = useState<LegalTab>(
    () => parseLegalRoute(window.location.pathname) ?? 'privacy',
  );
  const [showCookieConsent, setShowCookieConsent] = useState(() => !hasParentCookieConsent());
  const [showParentGate, setShowParentGate] = useState(false);
  const [showParentsHub, setShowParentsHub] = useState(false);
  const parentUnlockedUntilRef = useRef<number>(0);

  const openBookById = useCallback(async (book: Book, targetPageId?: string | null) => {
    setActiveBook(book);
    setLoadingPages(true);
    try {
      const pages = await syncBookPages(book.id);
      setBookPages(pages);
      if (targetPageId) {
        const match = pages.find((p) => p.id === targetPageId) || null;
        if (match) {
          void ensurePageCached(match);
          setActivePage(match);
        }
      }
    } finally {
      setLoadingPages(false);
    }
  }, []);

  const syncRouteWithState = useCallback(
    async (availableBooks: Book[]) => {
      const { bookId, pageId } = parseRoute(window.location.pathname);
      if (!bookId) {
        setActivePage(null);
        setActiveBook(null);
        setBookPages([]);
        return;
      }
      const foundBook = availableBooks.find((b) => b.id === bookId);
      if (foundBook) {
        if (!pageId) setActivePage(null);
        await openBookById(foundBook, pageId);
      }
    },
    [openBookById],
  );

  const activeBookRef = useRef<Book | null>(null);
  const bookPagesCountRef = useRef(0);
  const syncingRef = useRef(false);
  activeBookRef.current = activeBook;
  bookPagesCountRef.current = bookPages.length;

  const runBookSync = useCallback(async (manual = false) => {
    if (syncingRef.current && !manual) return [];
    syncingRef.current = true;
    setSyncState('syncing');
    try {
      const result = await syncBooks(manual);
      setBooks(result.books);

      let extraBookNewPages = 0;
      const currentBook = activeBookRef.current;
      if (manual && result.online && currentBook) {
        const prevCount = bookPagesCountRef.current;
        const freshPages = await syncBookPages(currentBook.id);
        setBookPages(freshPages);
        if (freshPages.length > prevCount) {
          extraBookNewPages = freshPages.length - prevCount;
        }
      }

      const totalNewImages = Math.max(result.newImagesCount, extraBookNewPages);

      if (!result.online) {
        setSyncState('offline');
        if (manual) {
          setSyncNotice({
            tone: 'offline',
            message: 'Offline & ready! All your saved pictures are right here.',
            id: Date.now(),
          });
        }
      } else if (totalNewImages > 0 || result.addedCount > 0) {
        setNewCount(totalNewImages || result.addedCount);
        setSyncState('updated');
        if (manual) {
          const imgLabel = totalNewImages === 1 ? 'picture' : 'pictures';
          setSyncNotice({
            tone: 'new',
            message:
              totalNewImages > 0
                ? `Yay! ${totalNewImages} brand-new ${imgLabel} downloaded for you!`
                : `Yay! ${result.addedCount} brand-new colouring book${result.addedCount === 1 ? '' : 's'} downloaded!`,
            id: Date.now(),
          });
        }
      } else {
        setSyncState('synced');
        if (manual) {
          setSyncNotice({
            tone: 'uptodate',
            message: "You're all caught up! Every cute picture is already here to paint!",
            id: Date.now(),
          });
        }
      }
      return result.books;
    } finally {
      syncingRef.current = false;
    }
  }, []);

  useEffect(() => {
    void requestPersistentStorage();

    Promise.all([getLocalCatalog(), getSavedDrawingIds()]).then(async ([local, saved]) => {
      setSavedDrawingIds(saved);
      if (local.books.length > 0) {
        setBooks(local.books);
        await syncRouteWithState(local.books);
      }
      const freshBooks = await runBookSync();
      if (local.books.length === 0 && freshBooks.length > 0) {
        await syncRouteWithState(freshBooks);
      }
    });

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
  }, [runBookSync, syncRouteWithState]);

  // Handle browser Back / Forward buttons cleanly
  useEffect(() => {
    const onPopState = () => {
      void syncRouteWithState(books);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [books, syncRouteWithState]);

  // Keep SEO title, meta description & canonical URL synced with current route
  useEffect(() => {
    if (activePage && activeBook) {
      updateSeoHead(
        `${activePage.title} — Free ${activeBook.title} Colouring Page | SnugPaint`,
        `Colour ${activePage.title} online for free in SnugPaint! Clean, ad-free ${activeBook.title.toLowerCase()} colouring drawing for ages 3 and up with finger touch and active stylus.`,
        `/category/${encodeURIComponent(activeBook.id)}/${encodeURIComponent(activePage.id)}`,
      );
    } else if (activeBook) {
      updateSeoHead(
        `${activeBook.title} Colouring Pages — Free Kids Colouring Book | SnugPaint`,
        `Explore free, ad-free ${activeBook.title.toLowerCase()} colouring pages for ages 3 and up on SnugPaint. Works offline on tablets, phones, and Android.`,
        `/category/${encodeURIComponent(activeBook.id)}`,
      );
    } else {
      updateSeoHead(
        'SnugPaint — Tap, Paint & Play! Free Kids Colouring Books',
        'Tap, Paint & Play! SnugPaint is a 100% free, ad-free, offline-first colouring app for ages 3 and up. Colour cute storybook drawings with finger touch or active stylus on web and Android.',
        '/',
      );
    }
  }, [activeBook, activePage]);

  const handleSelectBook = useCallback(
    async (book: Book | null) => {
      if (!book) {
        window.history.pushState(null, '', '/');
        setActiveBook(null);
        setBookPages([]);
        return;
      }
      window.history.pushState(null, '', `/category/${encodeURIComponent(book.id)}`);
      await openBookById(book, null);
    },
    [openBookById],
  );

  const handleSelectPage = useCallback((page: PageItem) => {
    openedFromMyArtRef.current = false;
    void ensurePageCached(page);
    window.history.pushState(
      null,
      '',
      `/category/${encodeURIComponent(page.bookId)}/${encodeURIComponent(page.id)}`,
    );
    setActivePage(page);
  }, []);

  const handleSelectFromHomePage = useCallback(
    (page: PageItem) => {
      openedFromMyArtRef.current = true;
      const foundBook = books.find((b) => b.id === page.bookId) || null;
      setActiveBook(foundBook);
      void ensurePageCached(page);
      window.history.pushState(
        null,
        '',
        `/category/${encodeURIComponent(page.bookId)}/${encodeURIComponent(page.id)}`,
      );
      setActivePage(page);
    },
    [books],
  );

  const handleBackFromWorkspace = useCallback(() => {
    if (openedFromMyArtRef.current) {
      openedFromMyArtRef.current = false;
      setActiveBook(null);
      setBookPages([]);
      window.history.pushState(null, '', '/');
      setActivePage(null);
      return;
    }
    if (activeBook) {
      window.history.pushState(null, '', `/category/${encodeURIComponent(activeBook.id)}`);
    } else {
      window.history.pushState(null, '', '/');
    }
    setActivePage(null);
  }, [activeBook]);

  // Build the "My Art" Gallery list (newest coloured drawings first)
  useEffect(() => {
    let active = true;
    Promise.all([getSavedDrawingsMeta(), getLocalCatalog()])
      .then(([savedMeta, local]) => {
        if (!active) return;
        setAllLocalPages(local.pages);
        const pageMap = new Map(local.pages.map((p) => [p.id, p]));
        const bookMap = new Map(
          (books.length > 0 ? books : local.books).map((b) => [b.id, b]),
        );
        const items: SavedArtItem[] = [];
        for (const rec of savedMeta) {
          const pg = pageMap.get(rec.pageId);
          if (!pg) continue;
          const bk = bookMap.get(pg.bookId);
          if (!bk) continue;
          items.push({ page: pg, book: bk, updatedAt: rec.updatedAt });
        }
        setSavedArtItems(items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [books, savedDrawingIds, progressVersion]);

  const openedFromMyArtRef = useRef(false);

  const handleSelectSavedArt = useCallback((item: SavedArtItem) => {
    openedFromMyArtRef.current = true;
    setActiveBook(item.book);
    void ensurePageCached(item.page);
    window.history.pushState(
      null,
      '',
      `/category/${encodeURIComponent(item.book.id)}/${encodeURIComponent(item.page.id)}`,
    );
    setActivePage(item.page);
  }, []);

  const handleProgressSaved = useCallback((pageId: string) => {
    setSavedDrawingIds((prev) => {
      const next = new Set(prev);
      next.add(pageId);
      return next;
    });
    setProgressVersion((v) => v + 1);
  }, []);

  const handleProgressDeleted = useCallback((pageId: string) => {
    setSavedDrawingIds((prev) => {
      if (!prev.has(pageId)) return prev;
      const next = new Set(prev);
      next.delete(pageId);
      return next;
    });
    setProgressVersion((v) => v + 1);
  }, []);

  const handleOpenParentsHub = useCallback(() => {
    if (Date.now() < parentUnlockedUntilRef.current) {
      setShowParentsHub(true);
    } else {
      setShowParentGate(true);
    }
  }, []);

  const handleDrawingsChanged = useCallback(async () => {
    const ids = await getSavedDrawingIds();
    setSavedDrawingIds(ids);
    setProgressVersion((v) => v + 1);
  }, []);

  const handleAcceptCookieConsent = useCallback(() => {
    saveParentCookieConsent();
    setShowCookieConsent(false);
  }, []);

  if (activePage) {
    return (
      <Suspense fallback={<div className="h-dvh w-screen"><SnugPaintLoader /></div>}>
        <ColouringWorkspace
          page={activePage}
          onBack={handleBackFromWorkspace}
          onProgressSaved={handleProgressSaved}
          onProgressDeleted={handleProgressDeleted}
        />
        {showCookieConsent && (
          <CookieConsentModal
            onAccept={handleAcceptCookieConsent}
            onViewPolicy={() => {
              setLegalInitialTab('data');
              setShowLegal(true);
            }}
          />
        )}
        {showLegal && (
          <LegalModal
            initialTab={legalInitialTab}
            onClose={() => setShowLegal(false)}
          />
        )}
      </Suspense>
    );
  }

  return (
    <>
      <HomeView
        books={books}
        allLocalPages={allLocalPages}
        activeBook={activeBook}
        bookPages={bookPages}
        loadingPages={loadingPages}
        savedDrawingIds={savedDrawingIds}
        savedArtItems={savedArtItems}
        progressVersion={progressVersion}
        syncState={syncState}
        newCount={newCount}
        syncNotice={syncNotice}
        onDismissSyncNotice={() => setSyncNotice(null)}
        onSelectBook={(b) => void handleSelectBook(b)}
        onSelectPage={handleSelectPage}
        onSelectSearchPage={handleSelectFromHomePage}
        onSelectSavedArt={handleSelectSavedArt}
        onManualSync={() => void runBookSync(true)}
        onOpenParentsHub={handleOpenParentsHub}
        onOpenLegal={(tab = 'privacy') => {
          setLegalInitialTab(tab);
          setShowLegal(true);
        }}
      />
      <Suspense fallback={null}>
        {showParentGate && (
          <ParentGateModal
            onUnlocked={() => {
              parentUnlockedUntilRef.current = Date.now() + 5 * 60 * 1000;
              setShowParentGate(false);
              setShowParentsHub(true);
            }}
            onClose={() => setShowParentGate(false)}
          />
        )}
        {showParentsHub && (
          <ParentsHubModal
            savedCount={savedDrawingIds.size}
            totalPagesCount={books.reduce((sum, b) => sum + (b.pageCount || 0), 0)}
            onDrawingsChanged={() => void handleDrawingsChanged()}
            onOpenLegalTab={(tab) => {
              setLegalInitialTab(tab);
              setShowLegal(true);
            }}
            onClose={() => setShowParentsHub(false)}
          />
        )}
        {showCookieConsent && (
          <CookieConsentModal
            onAccept={handleAcceptCookieConsent}
            onViewPolicy={() => {
              setLegalInitialTab('data');
              setShowLegal(true);
            }}
          />
        )}
        {showLegal && (
          <LegalModal
            initialTab={legalInitialTab}
            onClose={() => {
              setShowLegal(false);
              if (parseLegalRoute(window.location.pathname)) {
                window.history.replaceState(null, '', '/');
              }
            }}
          />
        )}
      </Suspense>
    </>
  );
}

export default App;
