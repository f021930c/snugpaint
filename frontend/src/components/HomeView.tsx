import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudOff,
  Sparkles,
} from 'lucide-react';
import type { Book, PageItem, SavedArtItem, SyncState } from '../types';
import { useOfflineImage } from '../hooks/useOfflineImage';
import { loadDrawingPreview } from '../storage/db';
import { playCuteClickSound } from '../engine/sounds';
import { SnugPaintLoader } from './SnugPaintLoader';
import { CuteBackButton, FourPointStar, PopupHeaderStars, PopupRainbowBar, SnugSwirlSvg, SoundToggleButton } from './PopupChrome';

interface HomeViewProps {
  books: Book[];
  allLocalPages: PageItem[];
  activeBook: Book | null;
  bookPages: PageItem[];
  loadingPages: boolean;
  savedDrawingIds: Set<string>;
  savedArtItems: SavedArtItem[];
  progressVersion: number;
  syncState: SyncState;
  newCount: number;
  syncNotice: { tone: 'new' | 'uptodate' | 'offline'; message: string; id: number } | null;
  onDismissSyncNotice: () => void;
  onSelectBook: (book: Book | null) => void;
  onSelectPage: (page: PageItem) => void;
  onSelectSearchPage: (page: PageItem) => void;
  onSelectSavedArt: (item: SavedArtItem) => void;
  onManualSync: () => void;
  onOpenParentsHub: () => void;
  onOpenLegal: (tab?: 'privacy' | 'terms' | 'data') => void;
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
            className="h-full w-full object-contain rounded-2xl bg-white pointer-events-none select-none"
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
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
            className="h-full w-full object-contain pointer-events-none select-none"
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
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

const REFRESH_SPARKLES = ['#FACC15', '#F97316', '#16A34A', '#2563EB', '#38BDF8'];

function burstRefreshSparkles(btn: HTMLElement) {
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  const rect = btn.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
    const dist = 42 + Math.random() * 22;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.classList.add('snug-click-sparkle');
    svg.style.left = `${cx - 7}px`;
    svg.style.top = `${cy - 7}px`;
    svg.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
    svg.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z');
    path.setAttribute('fill', REFRESH_SPARKLES[i % REFRESH_SPARKLES.length]);
    svg.appendChild(path);

    document.body.appendChild(svg);
    window.setTimeout(() => svg.remove(), 560);
  }
}

function MyArtCard({
  item,
  progressVersion,
  onClick,
}: {
  item: SavedArtItem;
  progressVersion: number;
  onClick: () => void;
}) {
  const blankThumb = useOfflineImage(item.page.thumbUrl);
  const colouredThumb = useColouredPreview(item.page.id, true, progressVersion);
  const displaySrc = colouredThumb || blankThumb;

  return (
    <a
      href={`/category/${encodeURIComponent(item.book.id)}/${encodeURIComponent(item.page.id)}`}
      onClick={(e) => {
        e.preventDefault();
        playCuteClickSound();
        onClick();
      }}
      data-testid={`my-art-card-${item.page.id}`}
      className="snug-art-card w-[138px] h-[184px] sm:w-[150px] sm:h-[198px] focus:outline-none focus:ring-4 focus:ring-blue-400"
    >
      <div className="relative flex-1 bg-white flex items-center justify-center p-2 pb-1.5">
        <span className="snug-art-star-badge" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24">
            <path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3-6.2 3.3 1.2-6.8-5-4.9 6.9-1z" fill="#FFFFFF" />
          </svg>
        </span>
        {displaySrc ? (
          <img
            src={displaySrc}
            alt={`${item.page.title} coloured artwork`}
            className="h-full w-full max-h-[126px] object-contain pointer-events-none select-none"
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            loading="lazy"
          />
        ) : (
          <div className="h-12 w-12 rounded-full bg-sky-100 animate-pulse" />
        )}
      </div>
      <div
        className="w-full px-2 py-2 text-center text-[13px] font-bold text-white leading-tight truncate"
        style={{ backgroundColor: item.book.color }}
      >
        {item.page.title}
      </div>
    </a>
  );
}

function MyArtShelf({
  items,
  progressVersion,
  onSelect,
}: {
  items: SavedArtItem[];
  progressVersion: number;
  onSelect: (item: SavedArtItem) => void;
}) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [leftSliding, setLeftSliding] = useState(false);
  const [rightSliding, setRightSliding] = useState(false);

  const updateArrows = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const maxScroll = vp.scrollWidth - vp.clientWidth;
    if (maxScroll <= 4) {
      setCanPrev(false);
      setCanNext(false);
    } else {
      setCanPrev(vp.scrollLeft > 2);
      setCanNext(vp.scrollLeft < maxScroll - 2);
    }
  }, []);

  useEffect(() => {
    updateArrows();
    window.addEventListener('resize', updateArrows);
    return () => window.removeEventListener('resize', updateArrows);
  }, [items.length, updateArrows]);

  const handleNav = (dir: -1 | 1, btn: HTMLButtonElement) => {
    const vp = viewportRef.current;
    if (!vp) return;
    playCuteClickSound();
    burstRefreshSparkles(btn);
    if (dir === -1) {
      setLeftSliding(false);
      window.requestAnimationFrame(() => setLeftSliding(true));
      window.setTimeout(() => setLeftSliding(false), 440);
    } else {
      setRightSliding(false);
      window.requestAnimationFrame(() => setRightSliding(true));
      window.setTimeout(() => setRightSliding(false), 440);
    }
    vp.scrollBy({ left: dir * 180, behavior: 'smooth' });
  };

  return (
    <section
      aria-label="My Art gallery"
      data-testid="my-art-shelf"
      className="snug-myart-card mb-6 px-3.5 sm:px-5 pt-5 pb-4 flex flex-col gap-3.5"
    >
      {/* Top 4-colour SnugPaint rainbow accent bar */}
      <div className="absolute top-0 left-0 right-0 flex h-[6px]" aria-hidden="true">
        <span className="flex-1 bg-[#F97316]" />
        <span className="flex-1 bg-[#FACC15]" />
        <span className="flex-1 bg-[#16A34A]" />
        <span className="flex-1 bg-[#2563EB]" />
      </div>

      {/* Header */}
      <div className="flex items-center justify-between gap-3 pt-0.5">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-white border-2 border-[#DCEBFA] shadow-[0_3px_8px_rgba(37,99,235,0.08)]"
            aria-hidden="true"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2C6.48 2 2 6.03 2 11c0 2.76 2.24 5 5 5h1.5c.83 0 1.5.67 1.5 1.5 0 .39-.15.74-.39 1.01-.23.26-.36.6-.36.99 0 1.38 1.12 2.5 2.5 2.5C17.45 22 22 17.07 22 11c0-4.97-4.48-9-10-9z"
                fill="#FDE68A"
                stroke="#D97706"
                strokeWidth="1.8"
              />
              <circle cx="7.5" cy="10.5" r="1.5" fill="#F97316" />
              <circle cx="10.5" cy="7" r="1.5" fill="#2563EB" />
              <circle cx="15" cy="7.5" r="1.5" fill="#16A34A" />
              <circle cx="17" cy="11.5" r="1.5" fill="#E11D48" />
            </svg>
          </div>
          <h2 className="snug-myart-title">My Art</h2>
          <span className="snug-myart-count">{items.length}</span>
        </div>

        <span className="hidden sm:inline text-sm font-semibold text-[#1E3A8A]">
          Tap any picture to admire or keep painting!
        </span>
      </div>

      {/* Centered Gallery with Animated 3D Flanking Arrows */}
      <div className="relative flex items-center justify-center gap-2 sm:gap-3.5">
        <div className="snug-art-arrow-wrap">
          <button
            type="button"
            disabled={!canPrev}
            onClick={(e) => handleNav(-1, e.currentTarget)}
            aria-label="Scroll left"
            className={`snug-art-nav is-left h-10 w-10 sm:h-12 sm:w-12 ${leftSliding ? 'is-sliding' : ''}`}
          >
            <svg className="h-5 w-5 sm:h-6 sm:w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <svg className="snug-hover-star s1" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#FACC15" />
          </svg>
          <svg className="snug-hover-star s2" width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#F97316" />
          </svg>
        </div>

        <div
          ref={viewportRef}
          onScroll={updateArrows}
          className="flex-1 overflow-x-auto overflow-y-hidden scroll-smooth no-scrollbar flex items-center py-1.5 px-1"
        >
          <div className="flex items-center gap-3.5 sm:gap-4 mx-auto">
            {items.map((item) => (
              <MyArtCard
                key={item.page.id}
                item={item}
                progressVersion={progressVersion}
                onClick={() => onSelect(item)}
              />
            ))}
          </div>
        </div>

        <div className="snug-art-arrow-wrap">
          <button
            type="button"
            disabled={!canNext}
            onClick={(e) => handleNav(1, e.currentTarget)}
            aria-label="Scroll right"
            className={`snug-art-nav is-right h-10 w-10 sm:h-12 sm:w-12 ${rightSliding ? 'is-sliding' : ''}`}
          >
            <svg className="h-5 w-5 sm:h-6 sm:w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
          <svg className="snug-hover-star s1" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#FACC15" />
          </svg>
          <svg className="snug-hover-star s2" width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#16A34A" />
          </svg>
        </div>
      </div>
    </section>
  );
}

export function HomeView({
  books,
  allLocalPages,
  activeBook,
  bookPages,
  loadingPages,
  savedDrawingIds,
  savedArtItems,
  progressVersion,
  syncState,
  newCount,
  syncNotice,
  onDismissSyncNotice,
  onSelectBook,
  onSelectPage,
  onSelectSearchPage,
  onSelectSavedArt,
  onManualSync,
  onOpenParentsHub,
  onOpenLegal,
}: HomeViewProps) {
  const [query, setQuery] = useState('');
  const [remoteSearchPages, setRemoteSearchPages] = useState<PageItem[]>([]);
  const [spinning, setSpinning] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [footerToast, setFooterToast] = useState('');
  const [showIosInstallGuide, setShowIosInstallGuide] = useState(false);
  const footerToastTimerRef = useRef<number | null>(null);
  const deferredInstallRef = useRef<
    (Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }) | null
  >(
    typeof window !== 'undefined'
      ? ((window as unknown as {
          __snugInstallPrompt?: Event & {
            prompt: () => Promise<void>;
            userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
          };
        }).__snugInstallPrompt ?? null)
      : null,
  );
  const isNativeAndroidApp =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { SnugPaintNative?: unknown }).SnugPaintNative);
  const [appInstalled, setAppInstalled] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia?.('(display-mode: standalone)')?.matches ||
        Boolean((navigator as Navigator & { standalone?: boolean }).standalone) ||
        isNativeAndroidApp
      : false,
  );
  const uaStr = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isIosDevice =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(uaStr) ||
      (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1));
  const isAndroidDevice = /Android/i.test(uaStr);
  const isMobileBrowser = isIosDevice || isAndroidDevice;
  const showAndroidAppPill = isAndroidDevice && !isNativeAndroidApp;
  const showInstallPill = !appInstalled;
  const installLabel = isMobileBrowser ? 'Add to Home' : 'Add to Desktop';

  const showFooterToast = useCallback((msg: string) => {
    setFooterToast(msg);
    if (footerToastTimerRef.current) window.clearTimeout(footerToastTimerRef.current);
    footerToastTimerRef.current = window.setTimeout(() => setFooterToast(''), 3600);
  }, []);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      const evt = e as Event & {
        prompt: () => Promise<void>;
        userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
      };
      deferredInstallRef.current = evt;
      (window as unknown as { __snugInstallPrompt?: Event }).__snugInstallPrompt = evt;
    };
    const onInstalled = () => {
      deferredInstallRef.current = null;
      (window as unknown as { __snugInstallPrompt?: Event }).__snugInstallPrompt = undefined;
      setAppInstalled(true);
      showFooterToast('SnugPaint added! It opens full-screen anytime offline!');
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [showFooterToast]);

  const handleInstallApp = async () => {
    playCuteClickSound();
    if (appInstalled) return;
    const promptEvt =
      deferredInstallRef.current ||
      (window as unknown as {
        __snugInstallPrompt?: Event & {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
        };
      }).__snugInstallPrompt;
    if (promptEvt) {
      try {
        await promptEvt.prompt();
        const choice = await promptEvt.userChoice;
        if (choice.outcome === 'accepted') {
          deferredInstallRef.current = null;
          (window as unknown as { __snugInstallPrompt?: Event }).__snugInstallPrompt = undefined;
          setAppInstalled(true);
          showFooterToast('SnugPaint added! Open it full-screen anytime!');
        }
        return;
      } catch {
        // Fall through to platform-specific instructions
      }
    }
    if (isIosDevice) {
      setShowIosInstallGuide(true);
    } else if (isAndroidDevice) {
      showFooterToast('Tap browser menu (⋮) → Install app / Add to Home screen!');
    } else {
      showFooterToast('Click the install icon in the address bar or browser menu → Install SnugPaint!');
    }
  };

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || activeBook || !navigator.onLine) {
      setRemoteSearchPages([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : { pages: [] }))
        .then((data: { pages?: PageItem[] }) => {
          setRemoteSearchPages(data.pages || []);
        })
        .catch(() => {});
    }, 150);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, activeBook]);

  const bookColorMap = useMemo(
    () => new Map(books.map((b) => [b.id, b.color])),
    [books],
  );

  const matchingPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const byId = new Map<string, PageItem>();
    for (const p of allLocalPages) {
      if (p.withdrawn) continue;
      if (p.title.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)) {
        byId.set(p.id, p);
      }
    }
    for (const p of remoteSearchPages) {
      if (!p.withdrawn && !byId.has(p.id)) {
        byId.set(p.id, p);
      }
    }
    return Array.from(byId.values()).slice(0, 48);
  }, [query, allLocalPages, remoteSearchPages]);

  useEffect(() => {
    if (!syncNotice) return;
    const t = window.setTimeout(() => onDismissSyncNotice(), 4500);
    return () => window.clearTimeout(t);
  }, [syncNotice, onDismissSyncNotice]);

  const handleRefreshClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    playCuteClickSound();
    burstRefreshSparkles(e.currentTarget);
    setPressed(true);
    setSpinning(false);
    window.requestAnimationFrame(() => setSpinning(true));
    onManualSync();
    window.setTimeout(() => setPressed(false), 140);
    window.setTimeout(() => setSpinning(false), 560);
  };

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return books;
    return books.filter((b) => b.title.toLowerCase().includes(q) || b.id.includes(q));
  }, [books, query]);

  return (
    <div className="min-h-dvh flex flex-col bg-[#FFF8F0] safe-top safe-bottom">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 bg-[#FFF8F0]/95 backdrop-blur px-4 py-3 border-b border-orange-200/70">
        <div className="flex items-center gap-3.5 sm:gap-5 min-w-0">
          {activeBook ? (
            <>
              <CuteBackButton
                onClick={() => onSelectBook(null)}
                ariaLabel="Back to books"
              />
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-[34px] font-bold tracking-[-0.01em] text-[#1E293B] truncate leading-tight">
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

        <div className="flex items-center gap-2 shrink-0">
          <SoundToggleButton />
          <div className="snug-back-wrap relative inline-flex items-center justify-center">
            <button
              type="button"
              onClick={handleRefreshClick}
              aria-label="Refresh colouring books"
              data-testid="refresh-sync-btn"
              className={`snug-refresh-btn gap-2 sm:gap-3 pl-2 pr-4 py-1.5 sm:pl-3 sm:pr-6 sm:py-2.5 text-[20px] sm:text-[25px] ${
                pressed ? 'is-pressed' : ''
              } ${syncState === 'syncing' || spinning ? 'is-spinning' : ''}`}
            >
              <span className="snug-refresh-badge h-8 w-8 sm:h-10 sm:w-10" aria-hidden="true">
                <span className="snug-badge-ripple" />
                {syncState === 'offline' && !spinning ? (
                  <CloudOff className="h-5 w-5 sm:h-6 sm:w-6" />
                ) : (
                  <svg
                    className="snug-refresh-icon h-5 w-5 sm:h-6 sm:w-6"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                    <path d="M3 3v5h5" />
                    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                    <path d="M16 16h5v5" />
                  </svg>
                )}
              </span>
              <span className="whitespace-nowrap">
                {syncState === 'offline' ? 'Offline' : 'Refresh'}
              </span>

              <svg className="snug-hover-star s1" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#FACC15" />
              </svg>
              <svg className="snug-hover-star s2" width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#F97316" />
              </svg>
            </button>
            <span className="snug-help-tooltip hidden sm:block" aria-hidden="true">
              {newCount > 0 ? `${newCount} new pages!` : 'Check for new pages!'}
            </span>
          </div>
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
                <div className="snug-search-shell scroll-mt-20">
                  <div className="snug-search-badge" aria-hidden="true">
                    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="7" />
                      <path d="m20 20-3.8-3.8" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onFocus={(e) => {
                      e.currentTarget.closest('.snug-search-shell')?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start',
                      });
                    }}
                    placeholder="Search categories or pictures (e.g. Puppy, Rocket, Dino...)"
                    aria-label="Search categories or pictures"
                    className="snug-search-input select-text"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      playCuteClickSound();
                      setQuery('');
                    }}
                    aria-label="Clear search"
                    className={`snug-search-clear ${query.trim().length > 0 ? 'is-visible' : ''}`}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              )}

              {savedArtItems.length > 0 && query.trim().length === 0 && (
                <MyArtShelf
                  items={savedArtItems}
                  progressVersion={progressVersion}
                  onSelect={onSelectSavedArt}
                />
              )}

              {query.trim().length > 0 ? (
                <div className="space-y-6">
                  {filteredBooks.length > 0 && (
                    <div>
                      <h2 className="mb-3 text-base sm:text-lg font-bold text-slate-700">
                        Categories ({filteredBooks.length})
                      </h2>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 sm:gap-6">
                        {filteredBooks.map((book) => (
                          <BookCard key={book.id} book={book} onClick={() => onSelectBook(book)} />
                        ))}
                      </div>
                    </div>
                  )}

                  {matchingPages.length > 0 && (
                    <div>
                      <h2 className="mb-3 text-base sm:text-lg font-bold text-slate-700">
                        Pictures ({matchingPages.length})
                      </h2>
                      <div
                        data-testid="search-pictures-grid"
                        className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 sm:gap-6"
                      >
                        {matchingPages.map((page) => (
                          <PageCard
                            key={page.id}
                            page={page}
                            accentColor={bookColorMap.get(page.bookId) || '#F97316'}
                            hasProgress={savedDrawingIds.has(page.id)}
                            progressVersion={progressVersion}
                            onClick={() => onSelectSearchPage(page)}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {filteredBooks.length === 0 && matchingPages.length === 0 && (
                    <div className="mx-auto max-w-md rounded-3xl bg-white p-6 text-center shadow-sm ring-2 ring-orange-100">
                      <p className="text-lg font-bold text-slate-800">
                        No pictures found for &ldquo;{query.trim()}&rdquo;
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-500">
                        Try searching for Puppy, Dino, Rocket, Unicorn, or Pizza!
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 sm:gap-6">
                  {filteredBooks.map((book) => (
                    <BookCard key={book.id} book={book} onClick={() => onSelectBook(book)} />
                  ))}
                </div>
              )}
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

      <div className="mt-auto mx-auto w-full max-w-6xl px-4 pb-5 pt-2 sm:px-6">
        <footer className="snug-site-footer px-5 sm:px-7 pt-6 pb-4 flex flex-col gap-5" aria-label="SnugPaint Footer">
          {/* Top 4-colour SnugPaint rainbow stripe */}
          <div className="absolute top-0 left-0 right-0 flex h-[6px]" aria-hidden="true">
            <span className="flex-1 bg-[#F97316]" />
            <span className="flex-1 bg-[#FACC15]" />
            <span className="flex-1 bg-[#16A34A]" />
            <span className="flex-1 bg-[#2563EB]" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[1.55fr_0.85fr_1fr] gap-6 items-start">
            {/* Brand & Kid-Safe Trust Seals */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center">
                <img
                  src="/logo-wordmark.png"
                  alt="SnugPaint — Tap, Paint & Play!"
                  className="h-10 sm:h-11 w-auto object-contain"
                  draggable={false}
                />
              </div>

              <p className="max-w-[360px] text-[13.5px] font-semibold leading-snug text-slate-700">
                A calm, joyful colouring book made for little artists — 100% free, ad-free, and ready to play offline anytime.
              </p>

              <p
                className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-[12.5px] font-semibold text-slate-600"
                aria-label="Kid-safe highlights"
              >
                <span className="inline-flex items-center gap-1 text-[#15803D]">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                  100% Free &amp; Ad-Free
                </span>
                <span aria-hidden="true" className="text-slate-400">&middot;</span>
                <span className="inline-flex items-center gap-1 text-[#1D4ED8]">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect width="18" height="11" x="3" y="11" rx="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  Kid-Safe &amp; No Tracking
                </span>
                <span aria-hidden="true" className="text-slate-400">&middot;</span>
                <span className="inline-flex items-center gap-1 text-[#C2410C]">
                  Works Offline
                </span>
                <span aria-hidden="true" className="text-slate-400">&middot;</span>
                <span className="inline-flex items-center gap-1 text-[#A16207]">
                  Ages 3+
                </span>
              </p>

              {(showAndroidAppPill || showInstallPill) && (
                <div className="flex flex-wrap items-center gap-2 pt-1.5">
                  {showAndroidAppPill && (
                    <a
                      href="/download/snugpaint.apk"
                      download="SnugPaint.apk"
                      onClick={() => {
                        playCuteClickSound();
                        showFooterToast('Downloading SnugPaint Android App!');
                      }}
                      className="snug-android-pill"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="6" y="3" width="12" height="18" rx="2" />
                        <path d="M12 17h.01" />
                      </svg>
                      Android App
                    </a>
                  )}
                  {showInstallPill && (
                    <button
                      type="button"
                      onClick={() => void handleInstallApp()}
                      data-testid="add-to-home-btn"
                      className="snug-desktop-pill"
                    >
                      {isMobileBrowser ? (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M3 10.5 12 3l9 7.5" />
                          <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
                        </svg>
                      ) : (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <rect x="2" y="3" width="20" height="14" rx="2" />
                          <path d="M8 21h8M12 17v4" />
                        </svg>
                      )}
                      {installLabel}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Explore & Parents/Legal side-by-side on mobile, 2 columns on desktop */}
            <div className="grid grid-cols-2 md:contents gap-6">
              <nav className="flex flex-col gap-2" aria-label="Explore">
                <h3 className="snug-footer-heading">Explore</h3>
                <ul className="flex flex-col gap-1.5 list-none m-0 p-0">
                  <li>
                    <button
                      type="button"
                      className="snug-footer-link"
                      onClick={() => {
                        playCuteClickSound();
                        setQuery('');
                        if (activeBook) onSelectBook(null);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                        showFooterToast('Showing all colouring categories!');
                      }}
                    >
                      Colouring Pages
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      className="snug-footer-link"
                      onClick={() => {
                        playCuteClickSound();
                        setQuery('');
                        if (activeBook) onSelectBook(null);
                        if (savedArtItems.length > 0) {
                          window.setTimeout(() => {
                            document.querySelector('[data-testid="my-art-shelf"]')?.scrollIntoView({
                              behavior: 'smooth',
                              block: 'start',
                            });
                          }, 80);
                          showFooterToast('Opening your My Art gallery!');
                        } else {
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                          showFooterToast('Paint any picture to start your My Art gallery!');
                        }
                      }}
                    >
                      My Art Gallery
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      className="snug-footer-link"
                      onClick={() => {
                        playCuteClickSound();
                        showFooterToast('Tip: Tap browser menu → Add to Home Screen for offline play!');
                      }}
                    >
                      Offline Play Guide
                    </button>
                  </li>
                </ul>
              </nav>

              <nav className="flex flex-col gap-2" aria-label="Parents and Legal">
                <h3 className="snug-footer-heading">Parents &amp; Legal</h3>
                <ul className="flex flex-col gap-1.5 list-none m-0 p-0">
                  <li>
                    <button
                      type="button"
                      data-testid="open-parents-hub-btn"
                      className="snug-footer-link"
                      onClick={() => {
                        playCuteClickSound();
                        onOpenParentsHub();
                      }}
                    >
                      Parents Corner
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      data-testid="open-legal-btn"
                      className="snug-footer-link"
                      onClick={() => {
                        playCuteClickSound();
                        onOpenLegal('privacy');
                      }}
                    >
                      Privacy Policy
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      className="snug-footer-link"
                      onClick={() => {
                        playCuteClickSound();
                        onOpenLegal('terms');
                      }}
                    >
                      Terms of Use
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      className="snug-footer-link"
                      onClick={() => {
                        playCuteClickSound();
                        onOpenLegal('data');
                      }}
                    >
                      Data &amp; Cookie Info
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      className="snug-footer-link"
                      onClick={() => {
                        playCuteClickSound();
                        onOpenLegal('privacy');
                      }}
                    >
                      COPPA Kid-Safe Notice
                    </button>
                  </li>
                </ul>
              </nav>
            </div>
          </div>

          {/* Bottom Copyright & Live Toast Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t-2 border-white/90 text-[12.5px] font-semibold text-slate-600">
            <span>&copy; 2026 SnugPaint &middot; All artwork stays safely on your device.</span>
            {footerToast && (
              <span
                role="status"
                aria-live="polite"
                className="animate-snug-pop inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#1D4ED8] shadow-xs"
              >
                {footerToast}
              </span>
            )}
          </div>
        </footer>
      </div>

      {/* Visual iOS "Add to Home Screen" Guide Modal (Apple restricts programmatic install prompts on iOS) */}
      {showIosInstallGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add SnugPaint to Home Screen"
          onClick={() => setShowIosInstallGuide(false)}
        >
          <div
            className="animate-snug-pop w-full max-w-[360px] overflow-hidden rounded-[28px] border-4 border-white bg-white shadow-[0_18px_40px_rgba(30,41,59,0.22)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative flex flex-col items-center gap-2.5 bg-gradient-to-br from-[#38BDF8] to-[#2563EB] px-5 pt-6 pb-5 text-center text-white">
              <PopupHeaderStars />
              <div className="animate-snug-bob flex h-14 w-14 items-center justify-center rounded-[18px] bg-white shadow-[0_5px_0_rgba(15,23,42,0.14)]">
                <SnugSwirlSvg size={38} />
              </div>
              <h2 className="text-[21px] font-bold leading-tight drop-shadow-[0_2px_0_rgba(15,23,42,0.14)]">
                Add SnugPaint to Home!
              </h2>
              <p className="text-[13.5px] font-semibold text-sky-50">
                Opens full-screen like a real app — even offline
              </p>
            </div>
            <PopupRainbowBar />

            <div className="flex flex-col gap-3 p-5 text-left">
              <div className="flex items-center gap-3 rounded-2xl bg-[#EAF6FF] p-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#2563EB] shadow-xs">
                  {/* Standard iOS Share icon */}
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 3v12" />
                    <path d="m7 8 5-5 5 5" />
                    <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
                  </svg>
                </span>
                <p className="text-[14px] font-semibold leading-snug text-slate-700">
                  <span className="font-bold text-[#1D4ED8]">1. Tap Share</span> in your iPhone browser bar (bottom in Safari, top-right in Chrome).
                </p>
              </div>

              <div className="flex items-center gap-3 rounded-2xl bg-[#FFF7ED] p-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#EA580C] shadow-xs">
                  {/* Standard iOS Add to Home Screen [+] icon */}
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="3" width="18" height="18" rx="4" />
                    <path d="M12 8v8M8 12h8" />
                  </svg>
                </span>
                <p className="text-[14px] font-semibold leading-snug text-slate-700">
                  <span className="font-bold text-[#C2410C]">2. Tap “Add to Home Screen”</span>, then tap <span className="font-bold">Add</span>!
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  playCuteClickSound();
                  setShowIosInstallGuide(false);
                }}
                className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 py-3 text-[17px] font-bold text-white shadow-[0_5px_0_#C2410C] transition-all hover:bg-[#FB923C] active:translate-y-1 active:shadow-[0_1px_0_#C2410C]"
              >
                Got it!
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
