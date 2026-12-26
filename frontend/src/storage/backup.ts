import { getAllDrawings, getDB } from './db';

export interface SnugPaintBackupEntry {
  pageId: string;
  updatedAt: number;
  dataUrl: string;
  previewUrl?: string;
}

export interface SnugPaintBackupFile {
  app: 'SnugPaint';
  formatVersion: 1;
  exportedAt: string;
  drawingCount: number;
  drawings: SnugPaintBackupEntry[];
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to encode drawing'));
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

/**
 * Exports every saved drawing from IndexedDB into a single self-contained `.snugpaint` file.
 * 100% offline — nothing is ever sent to any server.
 */
export async function exportSnugPaintBackup(): Promise<{ count: number; filename: string }> {
  const records = await getAllDrawings();
  const drawings: SnugPaintBackupEntry[] = [];

  for (const rec of records) {
    const dataUrl = await blobToDataUrl(rec.blob);
    const previewUrl = rec.previewBlob ? await blobToDataUrl(rec.previewBlob) : undefined;
    drawings.push({
      pageId: rec.pageId,
      updatedAt: rec.updatedAt || Date.now(),
      dataUrl,
      previewUrl,
    });
  }

  const payload: SnugPaintBackupFile = {
    app: 'SnugPaint',
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    drawingCount: drawings.length,
    drawings,
  };

  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `snugpaint-backup-${dateStamp}.snugpaint`;
  const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return { count: drawings.length, filename };
}

/**
 * Validates and safely merges a `.snugpaint` backup file into IndexedDB
 * without overwriting newer drawings already on the device.
 */
export async function importSnugPaintBackup(file: File): Promise<{ restored: number; skippedNewer: number }> {
  const raw = await file.text();
  let parsed: Partial<SnugPaintBackupFile>;
  try {
    parsed = JSON.parse(raw) as Partial<SnugPaintBackupFile>;
  } catch {
    throw new Error('This file is not a valid SnugPaint backup.');
  }

  if (parsed.app !== 'SnugPaint' || parsed.formatVersion !== 1 || !Array.isArray(parsed.drawings)) {
    throw new Error('Please choose a valid .snugpaint backup file.');
  }

  const db = await getDB();
  let restored = 0;
  let skippedNewer = 0;

  for (const entry of parsed.drawings) {
    if (!entry || typeof entry.pageId !== 'string' || typeof entry.dataUrl !== 'string') {
      continue;
    }
    const existing = await db.get('drawings', entry.pageId);
    const incomingTime = Number(entry.updatedAt) || Date.now();
    if (existing && (existing.updatedAt || 0) > incomingTime) {
      skippedNewer += 1;
      continue;
    }

    const blob = await dataUrlToBlob(entry.dataUrl);
    const previewBlob = entry.previewUrl ? await dataUrlToBlob(entry.previewUrl) : undefined;
    await db.put('drawings', {
      pageId: entry.pageId,
      blob,
      previewBlob,
      updatedAt: incomingTime,
    });
    restored += 1;
  }

  return { restored, skippedNewer };
}
