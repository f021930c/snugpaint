import { useEffect, useState } from 'react';
import { getAssetBlob } from '../storage/db';

/**
 * Resolves an artwork URL from IndexedDB first (works 100% offline),
 * falling back to the direct URL if not yet cached.
 */
export function useOfflineImage(url?: string | null): string | null {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!url) {
      setSrc(null);
      return;
    }
    let active = true;
    let objectUrl: string | null = null;

    getAssetBlob(url)
      .then((blob) => {
        if (!active) return;
        if (blob) {
          objectUrl = URL.createObjectURL(blob);
          setSrc(objectUrl);
        } else {
          setSrc(url);
        }
      })
      .catch(() => {
        if (active) setSrc(url);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  return src;
}
