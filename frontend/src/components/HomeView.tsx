import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CloudOff,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import type { Book, PageItem, SyncState } from '../types';
import { useOfflineImage } from '../hooks/useOfflineImage';
import { loadDrawingPreview } from '../storage/db';
import { playBackSound, playCuteClickSound } from '../engine/sounds';
import { SnugPaintLoader } from './SnugPaintLoader';
import { FourPointStar, PopupHeaderStars, PopupRainbowBar, SnugSwirlSvg } from './PopupChrome';

interface HomeViewProps {
  books: Book[];
  activeBook: Book | null;
  bookPages: PageItem[];
  loadingPages: boolean;
  savedDrawingIds: Set<string>;
  progressVersion: number;
  syncState: SyncState;
  newCount: number;
  syncNotice: { tone: 'new' | 'uptodate' | 'offline'; message: string; id: number } | null;
  onDismissSyncNotice: () => void;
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
        playCuteClickSound();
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
        playCuteClickSound();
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

function ChunkyRefreshIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="5.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M10.5 22.5A14 14 0 0 1 34.8 14.2" />
      <path d="M35.5 8.5v6.5h-6.5" />
      <path d="M37.5 25.5A14 14 0 0 1 13.2 33.8" />
      <path d="M12.5 39.5V33h6.5" />
    </svg>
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
  syncNotice,
  onDismissSyncNotice,
  onSelectBook,
  onSelectPage,
  onManualSync,
  onOpenLegal,
}: HomeViewProps) {
  const [query, setQuery] = useState('');
  const [spinning, setSpinning] = useState(false);

  useEffect(() => {
    if (!syncNotice) return;
    const t = window.setTimeout(() => onDismissSyncNotice(), 4500);
    return () => window.clearTimeout(t);
  }, [syncNotice, onDismissSyncNotice]);

  const handleRefreshClick = () => {
    playCuteClickSound();
    setSpinning(true);
    onManualSync();
    window.setTimeout(() => setSpinning(false), 750);
  };

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return books;
    return books.filter((b) => b.title.toLowerCase().includes(q) || b.id.includes(q));
  }, [books, query]);

  return (
    <div className="min-h-dvh flex flex-col bg-[#FFF8F0] safe-top safe-bottom">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 bg-[#FFF8F0]/95 backdrop-blur px-4 py-3 border-b border-orange-200/70">
        <div className="flex items-center gap-3 min-w-0">
          {activeBook ? (
            <>
              <button
                type="button"
                onClick={() => {
                  playBackSound();
                  onSelectBook(null);
                }}
                aria-label="Back to books"
                title="Back"
                className="group flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:from-orange-500 hover:via-rose-500 hover:to-amber-400 hover:shadow-md active:translate-y-0 active:scale-90"
              >
                <ArrowLeft className="h-7 w-7 transition-transform duration-200 group-hover:-translate-x-1 group-hover:scale-110" />
              </button>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-black text-slate-800 truncate">
                  {activeBook.title}
                </h1>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-start min-w-0">
              <h1 className="m-0 leading-none">
                <img
                  src="/logo-wordmark.png"
                  alt="SnugPaint — Tap, Paint & Play! Free Kids Colouring Books"
                  className="h-11 sm:h-13 w-auto object-contain"
                />
              </h1>
              {books.length > 0 && (
                <p className="mt-0.5 text-xs sm:text-sm font-extrabold text-orange-500">
                  Tap, Paint &amp; Play!
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefreshClick}
            aria-label="Refresh colouring books"
            title="Refresh & check for new colouring pages"
            data-testid="refresh-sync-btn"
            className={`animate-snug-gradient group flex items-center gap-1.5 sm:gap-2 rounded-full px-3 sm:px-4 py-2 text-xs sm:text-sm font-black text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 active:scale-95 ring-2 ring-white/80 ${
              syncState === 'offline'
                ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-400 shadow-amber-500/25'
                : syncState === 'syncing' || spinning
                  ? 'bg-gradient-to-r from-orange-500 via-pink-500 to-violet-500 shadow-pink-500/25'
                  : 'bg-gradient-to-r from-sky-500 via-teal-400 to-emerald-500 shadow-teal-500/25'
            }`}
          >
            <span className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-white/25">
              {syncState === 'offline' && !spinning ? (
                <CloudOff className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
              ) : (
                <ChunkyRefreshIcon
                  className={`h-4 w-4 sm:h-5 sm:w-5 transition-transform duration-500 ${
                    syncState === 'syncing' || spinning ? 'animate-spin' : 'group-hover:rotate-180'
                  }`}
                />
              )}
            </span>
            <span className="whitespace-nowrap">
              {syncState === 'syncing' || spinning
                ? 'Refreshing…'
                : syncState === 'offline'
                  ? 'Offline'
                  : newCount > 0
                    ? `Refresh · +${newCount}`
                    : 'Refresh'}
            </span>
          </button>
        </div>
      </header>

      {syncNotice && (
        <div
          key={syncNotice.id}
          role="status"
          aria-live="polite"
          data-testid="sync-toast"
          onClick={onDismissSyncNotice}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-snug-pop w-full max-w-[340px] overflow-hidden rounded-[28px] border-4 border-white bg-white text-center shadow-[0_18px_40px_rgba(30,41,59,0.18)]"
          >
            <div
              className="relative flex flex-col items-center gap-3 px-6 pt-6 pb-6 text-white"
              style={{
                background:
                  syncNotice.tone === 'new'
                    ? 'linear-gradient(155deg, #34D399 0%, #0D9488 100%)'
                    : syncNotice.tone === 'offline'
                      ? 'linear-gradient(155deg, #FBBF24 0%, #EA580C 100%)'
                      : 'linear-gradient(155deg, #38BDF8 0%, #2563EB 100%)',
              }}
            >
              <PopupHeaderStars />
              <div className="animate-snug-float flex h-16 w-16 items-center justify-center rounded-[20px] bg-white shadow-[0_6px_0_rgba(15,23,42,0.12)]">
                {syncNotice.tone === 'offline' ? (
                  <CloudOff className="h-9 w-9 text-amber-500" />
                ) : (
                  <SnugSwirlSvg size={42} />
                )}
              </div>
              <h2 className="text-[23px] font-bold leading-tight [text-shadow:0_2px_0_rgba(15,23,42,0.14)]">
                {syncNotice.tone === 'new'
                  ? 'New Pictures Ready!'
                  : syncNotice.tone === 'offline'
                    ? 'Offline & Ready!'
                    : 'All Sparkly & Up to Date!'}
              </h2>
            </div>

            <PopupRainbowBar />

            <div className="flex flex-col items-center gap-5 bg-white px-6 pt-5 pb-6">
              <p className="max-w-[280px] text-[16.5px] font-medium leading-[1.45] text-slate-700">
                {syncNotice.message}
              </p>
              <button
                type="button"
                onClick={() => {
                  playCuteClickSound();
                  onDismissSyncNotice();
                }}
                aria-label="Dismiss update message"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 py-3 text-[18px] font-bold text-white shadow-[0_5px_0_#C2410C] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#FB923C] hover:shadow-[0_6px_0_#C2410C] active:translate-y-1 active:shadow-[0_1px_0_#C2410C]"
              >
                <FourPointStar size={20} />
                <span>{syncNotice.tone === 'new' ? 'Yay, Let’s Paint!' : 'Awesome!'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 mx-auto w-full max-w-6xl p-4 sm:p-6">
        {!activeBook ? (
          books.length === 0 ? (
            <SnugPaintLoader srLabel="Loading your colouring books…" />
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
          <SnugPaintLoader srLabel={`Opening ${activeBook.title}…`} compact />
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
