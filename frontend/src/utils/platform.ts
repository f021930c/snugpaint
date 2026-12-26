export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1)
  );
}

export function isAndroidDevice(): boolean {
  return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');
}

export function isNativeAndroidApp(): boolean {
  return typeof window !== 'undefined' && Boolean(window.SnugPaintNative);
}

export function isStandaloneApp(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches) ||
    Boolean(navigator.standalone) ||
    isNativeAndroidApp()
  );
}
