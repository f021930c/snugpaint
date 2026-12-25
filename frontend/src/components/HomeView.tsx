import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CloudDownload,
  CloudOff,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import type { Book, PageItem, SyncState } from '../types';
import { useOfflineImage } from '../hooks/useOfflineImage';
import { loadDrawingPreview } from '../storage/db';
import { downloadBookOffline } from '../storage/sync';

interface HomeViewProps {
  books: Book[];
  activeBook: Book | null;
  bookPages: PageItem[];
  loadingPages: boolean;
  savedDrawingIds: Set<string>;
  progressVersion: number;
  syncState: SyncState;
  newCount: number;
  onSelectBook: (book: Book | null) => void;
  onSelectPage: (page: PageItem) => void;
  onManualSync: () => void;
  onOpenLegal: () => void;
}

function useColouredPreview(pageId: string, hasProgress: boolean, version: number): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!hasProgress) {
      setUrl(null);
      return;
    }
    let active = true;
    let objUrl: string | null = null;
    loadDrawingPreview(pageId)
      .then((blob) => {
        if (!active || !blob) return;
        objUrl = URL.createObjectURL(blob);
        setUrl(objUrl);
      })
      .catch(() => {});

    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [pageId, hasProgress, version]);

  return url;
}

function BookCard({ book, onClick }: { book: Book; onClick: () => void }) {
  const coverSrc = useOfflineImage(book.coverUrl);
  return (
    <a
      href={`/category/${encodeURIComponent(book.id)}`}
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
      data-testid={`book-card-${book.id}`}
      className="group relative flex flex-col overflow-hidden rounded-3xl bg-white shadow-md ring-2 ring-black/5 transition-transform active:scale-95 hover:scale-[1.02] focus:outline-none focus:ring-4 focus:ring-orange-400 text-left"
    >
      <div
        className="relative aspect-[4/4.3] w-full overflow-hidden flex items-center justify-center p-2"
        style={{ backgroundColor: `${book.color}1A` }}
      >
        {coverSrc ? (
          <img
            src={coverSrc}
            alt={`${book.title} free kids colouring book`}
            className="h-full w-full object-contain rounded-2xl bg-white"
            loading="lazy"
          />
        ) : (
          <span className="text-7xl">{book.emoji || '🎨'}</span>
        )}
        {typeof book.pageCount === 'number' && book.pageCount > 0 && (
          <span
            className="absolute top-3 right-3 rounded-full px-2.5 py-0.5 text-xs sm:text-sm font-extrabold text-white shadow"
            style={{ backgroundColor: book.color }}
          >
            {book.pageCount}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 px-3.5 py-3" style={{ backgroundColor: book.color }}>
        <span className="text-xl sm:text-2xl leading-none">{book.emoji || '🎨'}</span>
        <span className="text-base sm:text-lg font-extrabold text-white tracking-tight truncate">
          {book.title}
        </span>
      </div>
    </a>
  );
}

function PageCard({
  page,
  accentColor,
  hasProgress,
  progressVersion,
  onClick,
}: {
  page: PageItem;
  accentColor: string;
  hasProgress: boolean;
  progressVersion: number;
  onClick: () => void;
}) {
  const blankThumb = useOfflineImage(page.thumbUrl);
  const colouredThumb = useColouredPreview(page.id, hasProgress, progressVersion);
  const displaySrc = colouredThumb || blankThumb;

  return (
    <a
      href={`/category/${encodeURIComponent(page.bookId)}/${encodeURIComponent(page.id)}`}
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
      data-testid={`page-card-${page.id}`}
      data-coloured={colouredThumb ? 'true' : 'false'}
      className="group relative flex flex-col overflow-hidden rounded-3xl bg-white shadow-md ring-2 ring-black/5 transition-transform active:scale-95 hover:scale-[1.02] focus:outline-none focus:ring-4 focus:ring-orange-400"
    >
      <div className="relative aspect-[4/4.6] w-full bg-white p-2 flex items-center justify-center">
        {displaySrc ? (
          <img
            src={displaySrc}
            alt={`${page.title} colouring page`}
            className="h-full w-full object-contain"
            loading="lazy"
          />
        ) : (
          <div className="h-14 w-14 rounded-full bg-orange-100 animate-pulse" />
        )}
        {hasProgress && (
          <span
            data-testid={`coloured-badge-${page.id}`}
            className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-1 text-xs font-extrabold text-white shadow"
            title="Already coloured!"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Coloured
          </span>
        )}
      </div>
      <div
        className="w-full px-3 py-2 text-center font-extrabold text-white text-sm sm:text-base truncate"
        style={{ backgroundColor: accentColor }}
      >
        {page.title}
      </div>
    </a>
  );
}

export function HomeView({
  books,
  activeBook,
  bookPages,
  loadingPages,
  savedDrawingIds,
  progressVersion,
  syncState,
  newCount,
  onSelectBook,
  onSelectPage,
  onManualSync,
  onOpenLegal,
}: HomeViewProps) {
  const [query, setQuery] = useState('');
  const [dlProgress, setDlProgress] = useState<{ done: number; total: number } | null>(null);

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return books;
    return books.filter((b) => b.title.toLowerCase().includes(q) || b.id.includes(q));
  }, [books, query]);

  const handleDownloadBook = async () => {
    if (!bookPages.length || dlProgress) return;
    setDlProgress({ done: 0, total: bookPages.length });
    await downloadBookOffline(bookPages, (done, total) => setDlProgress({ done, total }));
    setTimeout(() => setDlProgress(null), 1200);
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#FFF8F0] safe-top safe-bottom">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 bg-[#FFF8F0]/95 backdrop-blur px-4 py-3 border-b border-orange-200/70">
        <div className="flex items-center gap-3 min-w-0">
          {activeBook ? (
            <button
              type="button"
              onClick={() => onSelectBook(null)}
              aria-label="Back to books"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-500 text-white shadow active:scale-95"
            >
              <ArrowLeft className="h-7 w-7" />
            </button>
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-400 to-pink-500 text-2xl shadow">
              🎨
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black text-slate-800 truncate">
              {activeBook ? activeBook.title : 'SnugPaint'}
            </h1>
            {!activeBook && books.length > 0 && (
              <p className="text-xs font-bold text-slate-500 hidden sm:block">
                Free Ad-Free Kids Colouring Books · Ages 3–7
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeBook && bookPages.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadBook}
              disabled={Boolean(dlProgress)}
              aria-label="Save entire book offline"
              className="flex items-center gap-1.5 rounded-full bg-emerald-500 px-3.5 py-2 text-xs sm:text-sm font-extrabold text-white shadow-sm active:scale-95 disabled:opacity-75"
            >
              <CloudDownload className="h-4 w-4" />
              <span>{dlProgress ? `${dlProgress.done}/${dlProgress.total}` : 'Save Offline'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onManualSync}
            aria-label="Sync colouring books"
            className="flex items-center gap-1.5 rounded-full bg-white px-3 py-2 text-xs sm:text-sm font-bold text-slate-700 shadow-sm ring-1 ring-slate-200 active:scale-95"
          >
            {syncState === 'syncing' && <RefreshCw className="h-4 w-4 animate-spin text-orange-500" />}
            {syncState === 'offline' && <CloudOff className="h-4 w-4 text-amber-600" />}
            {(syncState === 'synced' || syncState === 'idle' || syncState === 'updated') && (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            )}
            <span className="hidden sm:inline">
              {syncState === 'syncing'
                ? 'Checking…'
                : syncState === 'offline'
                  ? 'Offline Ready'
                  : newCount > 0
                    ? `+${newCount} New!`
                    : 'Ready Offline'}
            </span>
          </button>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl p-4 sm:p-6">
        {!activeBook ? (
          books.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="text-6xl mb-4">🎨</div>
              <p className="text-xl font-extrabold text-slate-700">Loading your colouring books…</p>
            </div>
          ) : (
            <>
              {books.length > 6 && (
                <div className="relative mb-5 max-w-md mx-auto">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Find a category (e.g. Puppies, Dinosaurs, Space…)"
                    aria-label="Search colouring categories"
                    className="w-full rounded-2xl bg-white pl-11 pr-10 py-2.5 text-sm font-semibold text-slate-800 shadow-xs ring-1 ring-orange-200 focus:outline-none focus:ring-2 focus:ring-orange-400 select-text"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Clear search"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 sm:gap-6">
                {filteredBooks.map((book) => (
                  <BookCard key={book.id} book={book} onClick={() => onSelectBook(book)} />
                ))}
              </div>
            </>
          )
        ) : loadingPages && bookPages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="text-5xl mb-3">{activeBook.emoji || '🎨'}</div>
            <p className="text-lg font-extrabold text-slate-700">Opening {activeBook.title}…</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 sm:gap-6">
            {bookPages.map((page) => (
              <PageCard
                key={page.id}
                page={page}
                accentColor={activeBook.color}
                hasProgress={savedDrawingIds.has(page.id)}
                progressVersion={progressVersion}
                onClick={() => onSelectPage(page)}
              />
            ))}
          </div>
        )}
      </main>

      <footer className="mt-auto border-t border-orange-200/70 bg-white/70 px-4 py-3 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center sm:justify-between gap-3">
          <span>SnugPaint · 100% Free &amp; Ad-Free · Add to Home Screen for offline play</span>
          <div className="flex items-center gap-4">
            <a
              href="/download/snugpaint.apk"
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800 underline underline-offset-2"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Android App
            </a>
            <button
              type="button"
              onClick={onOpenLegal}
              data-testid="open-legal-btn"
              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-orange-600 underline underline-offset-2"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Privacy, Terms &amp; Data Info
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
