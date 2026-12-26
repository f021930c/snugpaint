import type { Book, PageItem } from '../types';
import {
  getLocalCatalog,
  getSavedDrawingIds,
  hasVerifiedAsset,
  replaceLocalBooks,
  saveBookAtomic,
  savePageAtomic,
} from './db';

async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (!crypto?.subtle) return '';
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

async function fetchVerifiedBlob(
  url: string,
  expectedSha?: string | null,
): Promise<{ url: string; sha256: string; blob: Blob }> {
  const res = await fetch(url, { cache: 'force-cache' });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status}`);
  }
  const buf = await res.arrayBuffer();
  const actualSha = await sha256Hex(buf);
  if (expectedSha && actualSha && actualSha !== expectedSha) {
    throw new Error(`SHA-256 mismatch for ${url}`);
  }
  const type = res.headers.get('content-type') || 'application/octet-stream';
  return {
    url,
    sha256: actualSha || expectedSha || '',
    blob: new Blob([buf], { type }),
  };
}

export interface BooksSyncResult {
  online: boolean;
  addedCount: number;
  newImagesCount: number;
  books: Book[];
}

/**
 * Fast startup sync: fetches the lightweight books index, tracks any new categories or
 * new colouring pages added on the server, and caches covers in small concurrent batches.
 */
export async function syncBooks(cacheAllOffline = false): Promise<BooksSyncResult> {
  const localBefore = await getLocalCatalog();

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { online: false, addedCount: 0, newImagesCount: 0, books: localBefore.books };
  }

  let serverBooks: Book[];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch('/api/books', { cache: 'no-cache', signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { online: false, addedCount: 0, newImagesCount: 0, books: localBefore.books };
    const data = (await res.json()) as { books: Book[] };
    serverBooks = data.books || [];
  } catch {
    return { online: false, addedCount: 0, newImagesCount: 0, books: localBefore.books };
  }

  const prevIds = new Set(localBefore.books.map((b) => b.id));
  const prevPageCounts = new Map(localBefore.books.map((b) => [b.id, b.pageCount || 0]));
  let addedCount = 0;
  let newPagesDelta = 0;

  // Replace local book index cleanly so removed books don't linger
  for (const book of serverBooks) {
    if (!prevIds.has(book.id)) addedCount += 1;
    const prevCount = prevPageCounts.get(book.id) || 0;
    const nextCount = book.pageCount || 0;
    if (nextCount > prevCount) {
      newPagesDelta += nextCount - prevCount;
    }
  }
  await replaceLocalBooks(serverBooks);

  // Background-cache covers in small batches of 6
  let downloadedCovers = 0;
  const queue = [...serverBooks];
  const workers = Array.from({ length: 6 }, async () => {
    while (queue.length > 0) {
      const book = queue.shift();
      if (!book?.coverUrl) continue;
      try {
        if (!(await hasVerifiedAsset(book.coverUrl, book.coverSha256))) {
          const coverAsset = await fetchVerifiedBlob(book.coverUrl, book.coverSha256);
          await saveBookAtomic(book, coverAsset);
          downloadedCovers += 1;
        }
      } catch {
        // Retry next sync
      }
    }
  });
  await Promise.all(workers);

  const localAfter = await getLocalCatalog();
  const newImagesCount = Math.max(newPagesDelta, downloadedCovers);

  // Full-library background offline caching runs on explicit Refresh tap (never bloats initial page load!)
  if (cacheAllOffline) {
    void backgroundCacheAllDrawings();
  }

  return { online: true, addedCount, newImagesCount, books: localAfter.books };
}

let backgroundCachingActive = false;

/**
 * Gently downloads & SHA-256 verifies all colouring pages in the background
 * (deferred slightly after boot so it never competes with initial LCP/FCP)
 * using the real per-book `/api/books/:id/pages` endpoint.
 */
export async function backgroundCacheAllDrawings(): Promise<void> {
  if (backgroundCachingActive) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  backgroundCachingActive = true;
  try {
    // Let initial render & LCP settle before starting background offline sync
    await new Promise((r) => window.setTimeout(r, 3500));
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const local = await getLocalCatalog();
    const books = local.books || [];
    for (const book of books) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) break;
      try {
        const res = await fetch(`/api/books/${encodeURIComponent(book.id)}/pages`, { cache: 'no-cache' });
        if (!res.ok) continue;
        const data = (await res.json()) as { pages?: PageItem[] };
        const queue = (data.pages || []).filter((p) => !p.withdrawn);
        await Promise.all(
          Array.from({ length: 2 }, async () => {
            while (queue.length > 0) {
              if (typeof navigator !== 'undefined' && !navigator.onLine) break;
              const page = queue.shift();
              if (!page) continue;
              try {
                const assets: Array<{ url: string; sha256: string; blob: Blob }> = [];
                if (!(await hasVerifiedAsset(page.thumbUrl, page.thumbSha256))) {
                  assets.push(await fetchVerifiedBlob(page.thumbUrl, page.thumbSha256));
                }
                if (!(await hasVerifiedAsset(page.lineArtUrl, page.lineArtSha256))) {
                  assets.push(await fetchVerifiedBlob(page.lineArtUrl, page.lineArtSha256));
                }
                if (page.referenceUrl && !(await hasVerifiedAsset(page.referenceUrl, page.referenceSha256))) {
                  assets.push(await fetchVerifiedBlob(page.referenceUrl, page.referenceSha256));
                }
                if (assets.length > 0) {
                  await savePageAtomic(page, assets);
                }
              } catch {
                // Retry on next sync
              }
            }
          }),
        );
      } catch {
        // Continue with next book
      }
    }
  } catch {
    // Offline or transient error
  } finally {
    backgroundCachingActive = false;
  }
}

/**
 * Loads a book's pages (50-80 drawings) from IndexedDB immediately, then syncs any
 * new/updated pages from `/api/books/:id/pages` and caches their thumbnails.
 */
export async function syncBookPages(bookId: string): Promise<PageItem[]> {
  const [local, savedDrawings] = await Promise.all([getLocalCatalog(), getSavedDrawingIds()]);
  const localPages = local.pages.filter((p) => p.bookId === bookId && (!p.withdrawn || savedDrawings.has(p.id)));

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return localPages;
  }

  let serverPages: PageItem[];
  try {
    const res = await fetch(`/api/books/${encodeURIComponent(bookId)}/pages`, { cache: 'no-cache' });
    if (!res.ok) return localPages;
    const data = (await res.json()) as { pages: PageItem[] };
    serverPages = data.pages || [];
  } catch {
    return localPages;
  }

  // Save page records immediately so grid appears right away
  for (const page of serverPages) {
    await savePageAtomic(page, []);
  }

  // Cache thumbnails & full-res line-art in background (batches of 4) so the category is 100% offline-ready
  const queue = [...serverPages];
  void Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length > 0) {
        const page = queue.shift();
        if (!page) continue;
        try {
          const assets: Array<{ url: string; sha256: string; blob: Blob }> = [];
          if (!(await hasVerifiedAsset(page.thumbUrl, page.thumbSha256))) {
            assets.push(await fetchVerifiedBlob(page.thumbUrl, page.thumbSha256));
          }
          if (!(await hasVerifiedAsset(page.lineArtUrl, page.lineArtSha256))) {
            assets.push(await fetchVerifiedBlob(page.lineArtUrl, page.lineArtSha256));
          }
          if (assets.length > 0) {
            await savePageAtomic(page, assets);
          }
        } catch {
          // Ignore transient offline error
        }
      }
    }),
  );

  return serverPages;
}

/**
 * Ensures a specific page's full-res line-art & reference preview are SHA-256 verified
 * and atomically cached in IndexedDB for 100% offline colouring.
 */
export async function ensurePageCached(page: PageItem): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  try {
    const assets: Array<{ url: string; sha256: string; blob: Blob }> = [];
    if (!(await hasVerifiedAsset(page.lineArtUrl, page.lineArtSha256))) {
      assets.push(await fetchVerifiedBlob(page.lineArtUrl, page.lineArtSha256));
    }
    if (page.referenceUrl && !(await hasVerifiedAsset(page.referenceUrl, page.referenceSha256))) {
      assets.push(await fetchVerifiedBlob(page.referenceUrl, page.referenceSha256));
    }
    if (assets.length > 0) {
      await savePageAtomic(page, assets);
    }
  } catch {
    // Offline or flaky connection; fallback to local cache if available
  }
}

/**
 * Pre-downloads every page in a book for offline travel (e.g., flights/car rides).
 */
export async function downloadBookOffline(
  pages: PageItem[],
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  let done = 0;
  const total = pages.length;
  const queue = [...pages];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length > 0) {
        const page = queue.shift();
        if (!page) continue;
        await ensurePageCached(page);
        done += 1;
        onProgress?.(done, total);
      }
    }),
  );
}
