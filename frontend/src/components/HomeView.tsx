import { useState } from 'react';
import { ArrowLeft, CheckCircle2, CloudOff, Lock, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import type { Book, PageItem, SyncState } from '../types';
import { useOfflineImage } from '../hooks/useOfflineImage';

interface HomeViewProps {
  books: Book[];
  pages: PageItem[];
  savedDrawingIds: Set<string>;
  syncState: SyncState;
  newCount: number;
  onSelectPage: (page: PageItem) => void;
  onManualSync: () => void;
  onOpenLegal: () => void;
  onOpenAdmin: () => void;
}

function BookCard({ book, pageCount, onClick }: { book: Book; pageCount: number; onClick: () => void }) {
  const coverSrc = useOfflineImage(book.coverUrl);
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={`book-card-${book.id}`}
      className="group relative flex flex-col overflow-hidden rounded-3xl bg-white shadow-md ring-2 ring-black/5 transition-transform active:scale-95 hover:scale-[1.02] focus:outline-none focus:ring-4 focus:ring-orange-400 text-left"
    >
      <div
        className="relative aspect-[4/4.3] w-full overflow-hidden flex items-center justify-center"
        style={{ backgroundColor: `${book.color}22` }}
      >
        {coverSrc ? (
          <img src={coverSrc} alt={book.title} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <span className="text-7xl">{book.emoji || '🎨'}</span>
        )}
        <span
          className="absolute top-3 right-3 rounded-full px-3 py-1 text-sm font-extrabold text-white shadow"
          style={{ backgroundColor: book.color }}
        >
          {pageCount}
        </span>
      </div>
      <div className="flex items-center gap-2 px-4 py-3.5" style={{ backgroundColor: book.color }}>
        <span className="text-2xl leading-none">{book.emoji || '🎨'}</span>
        <span className="text-lg sm:text-xl font-extrabold text-white tracking-tight truncate">
          {book.title}
        </span>
      </div>
    </button>
  );
}

function PageCard({
  page,
  accentColor,
  hasProgress,
  onClick,
}: {
  page: PageItem;
  accentColor: string;
  hasProgress: boolean;
  onClick: () => void;
}) {
  const thumbSrc = useOfflineImage(page.thumbUrl);
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={`page-card-${page.id}`}
      className="group relative flex flex-col overflow-hidden rounded-3xl bg-white shadow-md ring-2 ring-black/5 transition-transform active:scale-95 hover:scale-[1.02] focus:outline-none focus:ring-4 focus:ring-orange-400"
    >
      <div className="relative aspect-[4/4.6] w-full bg-white p-2 flex items-center justify-center">
        {thumbSrc ? (
          <img src={thumbSrc} alt={page.title} className="h-full w-full object-contain" loading="lazy" />
        ) : (
          <div className="h-16 w-16 rounded-full bg-orange-100 animate-pulse" />
        )}
        {hasProgress && (
          <span
            className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-extrabold text-amber-950 shadow"
            title="You already started colouring this!"
          >
            <Sparkles className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
      <div
        className="w-full px-3 py-2.5 text-center font-extrabold text-white text-base sm:text-lg truncate"
        style={{ backgroundColor: accentColor }}
      >
        {page.title}
      </div>
    </button>
  );
}

export function HomeView({
  books,
  pages,
  savedDrawingIds,
  syncState,
  newCount,
  onSelectPage,
  onManualSync,
  onOpenLegal,
  onOpenAdmin,
}: HomeViewProps) {
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const activeBook = books.find((b) => b.id === activeBookId) || null;
  const visiblePages = activeBook ? pages.filter((p) => p.bookId === activeBook.id) : [];

  return (
    <div className="min-h-dvh flex flex-col bg-[#FFF8F0] safe-top safe-bottom">
      {/* Compact kid-friendly header */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 bg-[#FFF8F0]/95 backdrop-blur px-4 py-3 border-b border-orange-200/70">
        <div className="flex items-center gap-3 min-w-0">
          {activeBook ? (
            <button
              type="button"
              onClick={() => setActiveBookId(null)}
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
          <h1 className="text-xl sm:text-2xl font-black text-slate-800 truncate">
            {activeBook ? activeBook.title : 'Colouring Books'}
          </h1>
        </div>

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
      </header>

      {/* Main Book Shelf or Book Pages */}
      <main className="flex-1 mx-auto w-full max-w-6xl p-4 sm:p-6">
        {!activeBook ? (
          books.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="text-6xl mb-4">🎨</div>
              <p className="text-xl font-extrabold text-slate-700">Loading your colouring books…</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {books.map((book) => {
                const count = pages.filter((p) => p.bookId === book.id).length;
                if (count === 0) return null;
                return (
                  <BookCard
                    key={book.id}
                    book={book}
                    pageCount={count}
                    onClick={() => setActiveBookId(book.id)}
                  />
                );
              })}
            </div>
          )
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {visiblePages.map((page) => (
              <PageCard
                key={page.id}
                page={page}
                accentColor={activeBook.color}
                hasProgress={savedDrawingIds.has(page.id)}
                onClick={() => onSelectPage(page)}
              />
            ))}
          </div>
        )}
      </main>

      {/* Subtle Parent & Legal Footer (never intrusive for kids) */}
      <footer className="mt-auto border-t border-orange-200/70 bg-white/70 px-4 py-3 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center sm:justify-between gap-3">
          <span>100% Ad-Free &amp; Private · Tip for Parents: Add to Home Screen for offline play</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onOpenLegal}
              data-testid="open-legal-btn"
              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-orange-600 underline underline-offset-2"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Privacy, Terms &amp; Data Info
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              data-testid="open-admin-btn"
              className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-slate-800"
            >
              <Lock className="h-3.5 w-3.5" />
              Admin
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
