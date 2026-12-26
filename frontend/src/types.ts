export interface Book {
  id: string;
  title: string;
  color: string;
  emoji?: string;
  coverUrl?: string | null;
  coverSha256?: string | null;
  order: number;
  pageCount?: number;
}

export interface PageItem {
  id: string;
  bookId: string;
  title: string;
  ageBand?: string;
  version: number;
  withdrawn?: boolean;
  lineArtUrl: string;
  lineArtSha256: string;
  lineArtSize?: number;
  thumbUrl: string;
  thumbSha256: string;
  thumbSize?: number;
  referenceUrl?: string | null;
  referenceSha256?: string | null;
  width: number;
  height: number;
  updatedAt: string;
}

export type ToolId = 'bucket' | 'crayon' | 'marker' | 'brush' | 'rainbow' | 'glitter' | 'sticker' | 'eraser';

export type StickerId = 'star' | 'heart' | 'rainbow' | 'crown' | 'sun' | 'paw' | 'flower' | 'butterfly';

export interface SavedArtItem {
  page: PageItem;
  book: Book;
  updatedAt: number;
}

export type SyncState = 'idle' | 'syncing' | 'synced' | 'offline' | 'updated';
