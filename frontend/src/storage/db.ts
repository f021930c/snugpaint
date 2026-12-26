import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Book, PageItem } from '../types';

interface ColouringDB extends DBSchema {
  meta: {
    key: string;
    value: { key: string; value: unknown };
  };
  books: {
    key: string;
    value: Book;
  };
  pages: {
    key: string;
    value: PageItem;
  };
  assets: {
    key: string; // Asset URL
    value: {
      url: string;
      sha256: string;
      blob: Blob;
      savedAt: number;
    };
  };
  drawings: {
    key: string; // pageId
    value: {
      pageId: string;
      blob: Blob;
      previewBlob?: Blob;
      updatedAt: number;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<ColouringDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<ColouringDB>> {
  if (!dbPromise) {
    dbPromise = openDB<ColouringDB>('snugpaint-studio', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
        if (!db.objectStoreNames.contains('books')) db.createObjectStore('books', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('pages')) db.createObjectStore('pages', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets', { keyPath: 'url' });
        if (!db.objectStoreNames.contains('drawings')) db.createObjectStore('drawings', { keyPath: 'pageId' });
      },
    });
  }
  return dbPromise;
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore unsupported environments
  }
  return false;
}

export async function getLocalCatalog(): Promise<{ books: Book[]; pages: PageItem[] }> {
  const db = await getDB();
  const [books, pages] = await Promise.all([db.getAll('books'), db.getAll('pages')]);
  books.sort((a, b) => (a.order || 0) - (b.order || 0));
  return { books, pages };
}

export async function getAssetBlob(url: string): Promise<Blob | null> {
  const db = await getDB();
  const rec = await db.get('assets', url);
  return rec ? rec.blob : null;
}

export async function hasVerifiedAsset(url: string, sha256?: string | null): Promise<boolean> {
  const db = await getDB();
  const rec = await db.get('assets', url);
  if (!rec) return false;
  if (sha256 && rec.sha256 !== sha256) return false;
  return true;
}

export async function saveBookAtomic(
  book: Book,
  coverAsset?: { url: string; sha256: string; blob: Blob } | null,
): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['books', 'assets'], 'readwrite');
  if (coverAsset) {
    await tx.objectStore('assets').put({ ...coverAsset, savedAt: Date.now() });
  }
  await tx.objectStore('books').put(book);
  await tx.done;
}

export async function savePageAtomic(
  page: PageItem,
  assets: Array<{ url: string; sha256: string; blob: Blob }>,
): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['pages', 'assets'], 'readwrite');
  const assetStore = tx.objectStore('assets');
  for (const a of assets) {
    await assetStore.put({ ...a, savedAt: Date.now() });
  }
  await tx.objectStore('pages').put(page);
  await tx.done;
}

export async function replaceLocalBooks(books: Book[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('books', 'readwrite');
  await tx.store.clear();
  for (const b of books) {
    await tx.store.put(b);
  }
  await tx.done;
}

export async function saveDrawingProgress(pageId: string, blob: Blob, previewBlob?: Blob): Promise<void> {
  const db = await getDB();
  await db.put('drawings', { pageId, blob, previewBlob, updatedAt: Date.now() });
}

export async function deleteDrawingProgress(pageId: string): Promise<void> {
  const db = await getDB();
  await db.delete('drawings', pageId);
}

export async function loadDrawingProgress(pageId: string): Promise<Blob | null> {
  const db = await getDB();
  const rec = await db.get('drawings', pageId);
  return rec ? rec.blob : null;
}

export async function loadDrawingPreview(pageId: string): Promise<Blob | null> {
  const db = await getDB();
  const rec = await db.get('drawings', pageId);
  return rec?.previewBlob || null;
}

export async function getSavedDrawingIds(): Promise<Set<string>> {
  const db = await getDB();
  const keys = await db.getAllKeys('drawings');
  return new Set(keys);
}

export async function getSavedDrawingsMeta(): Promise<Array<{ pageId: string; updatedAt: number }>> {
  const db = await getDB();
  const all = await db.getAll('drawings');
  return all
    .map((d) => ({ pageId: d.pageId, updatedAt: d.updatedAt || 0 }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getAllDrawings(): Promise<
  Array<{ pageId: string; blob: Blob; previewBlob?: Blob; updatedAt: number }>
> {
  const db = await getDB();
  return db.getAll('drawings');
}

export async function clearAllDrawings(): Promise<void> {
  const db = await getDB();
  await db.clear('drawings');
}
