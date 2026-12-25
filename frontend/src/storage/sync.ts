import type { Book, Catalog, PageItem } from '../types';
import {
  getLocalCatalog,
  getSavedDrawingIds,
  hasVerifiedAsset,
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

export interface SyncResult {
  online: boolean;
  addedCount: number;
  books: Book[];
  pages: PageItem[];
}

/**
 * Syncs the server catalog into IndexedDB safely:
 * - Verifies SHA-256 checksums before committing atomically.
 * - Never deletes cached artwork when offline or server is unreachable.
 * - Preserves withdrawn pages if the child has a saved drawing on-device.
 */
export async function syncCatalog(): Promise<SyncResult> {
  const localBefore = await getLocalCatalog();

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { online: false, addedCount: 0, ...localBefore };
  }

  let catalog: Catalog;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch('/api/catalog', { cache: 'no-cache', signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      return { online: false, addedCount: 0, ...localBefore };
    }
    catalog = (await res.json()) as Catalog;
  } catch {
    return { online: false, addedCount: 0, ...localBefore };
  }

  let addedCount = 0;
  const savedDrawings = await getSavedDrawingIds();

  // 1. Sync books & cover images
  for (const book of catalog.books || []) {
    try {
      let coverAsset = null;
      if (book.coverUrl && !(await hasVerifiedAsset(book.coverUrl, book.coverSha256))) {
        coverAsset = await fetchVerifiedBlob(book.coverUrl, book.coverSha256);
      }
      await saveBookAtomic(book, coverAsset);
    } catch {
      // Skip failed book cover; retry next sync
    }
  }

  // 2. Sync pages & assets atomically
  const localPageMap = new Map(localBefore.pages.map((p) => [p.id, p]));
  for (const page of catalog.pages || []) {
    // If withdrawn on server, keep locally if child already drew on it
    if (page.withdrawn && !savedDrawings.has(page.id)) {
      continue;
    }
    try {
      const assetsToSave: Array<{ url: string; sha256: string; blob: Blob }> = [];

      if (!(await hasVerifiedAsset(page.lineArtUrl, page.lineArtSha256))) {
        assetsToSave.push(await fetchVerifiedBlob(page.lineArtUrl, page.lineArtSha256));
      }
      if (!(await hasVerifiedAsset(page.thumbUrl, page.thumbSha256))) {
        assetsToSave.push(await fetchVerifiedBlob(page.thumbUrl, page.thumbSha256));
      }
      if (page.referenceUrl && !(await hasVerifiedAsset(page.referenceUrl, page.referenceSha256))) {
        assetsToSave.push(await fetchVerifiedBlob(page.referenceUrl, page.referenceSha256));
      }

      const prev = localPageMap.get(page.id);
      if (!prev || prev.version !== page.version || assetsToSave.length > 0) {
        await savePageAtomic(page, assetsToSave);
        if (!prev) addedCount += 1;
      }
    } catch {
      // Corrupt or interrupted download discarded safely; previous version stays intact
    }
  }

  const localAfter = await getLocalCatalog();
  const visiblePages = localAfter.pages.filter((p) => !p.withdrawn || savedDrawings.has(p.id));
  return {
    online: true,
    addedCount,
    books: localAfter.books,
    pages: visiblePages,
  };
}
