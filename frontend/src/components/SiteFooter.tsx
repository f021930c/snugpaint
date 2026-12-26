import { useCallback, useEffect, useRef, useState } from 'react';
import { playCuteClickSound } from '../engine/sounds';
import { isAndroidDevice, isIosDevice, isNativeAndroidApp, isStandaloneApp } from '../utils/platform';
import { PopupHeaderStars, PopupRainbowBar, SnugSwirlSvg } from './PopupChrome';
import type { BeforeInstallPromptEvent } from '../global';

interface SiteFooterProps {
  hasActiveBook: boolean;
  hasSavedArt: boolean;
  onShowCategories: () => void;
  onShowMyArt: () => void;
  onOpenParentsHub: () => void;
  onOpenLegal: (tab?: 'privacy' | 'terms' | 'data') => void;
}

export function SiteFooter({
  hasActiveBook,
  hasSavedArt,
  onShowCategories,
  onShowMyArt,
  onOpenParentsHub,
  onOpenLegal,
}: SiteFooterProps) {
  const [footerToast, setFooterToast] = useState('');
  const [showIosInstallGuide, setShowIosInstallGuide] = useState(false);
  const footerToastTimerRef = useRef<number | null>(null);
  const deferredInstallRef = useRef<BeforeInstallPromptEvent | null>(
    typeof window !== 'undefined' ? (window.__snugInstallPrompt ?? null) : null,
  );
  const [appInstalled, setAppInstalled] = useState<boolean>(() => isStandaloneApp());

  const ios = isIosDevice();
  const android = isAndroidDevice();
  const nativeAndroid = isNativeAndroidApp();
  const isMobileBrowser = ios || android;
  const showAndroidAppPill = android && !nativeAndroid;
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
      const evt = e as BeforeInstallPromptEvent;
      deferredInstallRef.current = evt;
      window.__snugInstallPrompt = evt;
    };
    const onInstalled = () => {
      deferredInstallRef.current = null;
      window.__snugInstallPrompt = undefined;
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
    const promptEvt = deferredInstallRef.current || window.__snugInstallPrompt;
    if (promptEvt) {
      try {
        await promptEvt.prompt();
        const choice = await promptEvt.userChoice;
        if (choice.outcome === 'accepted') {
          deferredInstallRef.current = null;
          window.__snugInstallPrompt = undefined;
          setAppInstalled(true);
          showFooterToast('SnugPaint added! Open it full-screen anytime!');
        }
        return;
      } catch {
        // Fall through to platform-specific instructions
      }
    }
    if (ios) {
      setShowIosInstallGuide(true);
    } else if (android) {
      showFooterToast('Tap browser menu (⋮) → Install app / Add to Home screen!');
    } else {
      showFooterToast('Click the install icon in the address bar or browser menu → Install SnugPaint!');
    }
  };

  return (
    <>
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
            {/* Brand & Kid-Safe Highlights */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center">
                <img
                  src="/logo-wordmark-1x.webp"
                  srcSet="/logo-wordmark-1x.webp 1x, /logo-wordmark.webp 2x"
                  alt="SnugPaint — Tap, Paint & Play!"
                  width={123}
                  height={52}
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
                <span className="inline-flex items-center gap-1 text-[#C2410C]">Works Offline</span>
                <span aria-hidden="true" className="text-slate-400">&middot;</span>
                <span className="inline-flex items-center gap-1 text-[#854D0E]">Ages 3+</span>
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
                <h2 className="snug-footer-heading">Explore</h2>
                <ul className="flex flex-col gap-1.5 list-none m-0 p-0">
                  <li>
                    <button
                      type="button"
                      className="snug-footer-link"
                      onClick={() => {
                        playCuteClickSound();
                        onShowCategories();
                        if (hasActiveBook) window.scrollTo({ top: 0, behavior: 'smooth' });
                        else window.scrollTo({ top: 0, behavior: 'smooth' });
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
                        onShowMyArt();
                        if (hasSavedArt) {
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
                        if (ios) {
                          setShowIosInstallGuide(true);
                        } else {
                          showFooterToast('Tip: Tap browser menu → Add to Home Screen for offline play!');
                        }
                      }}
                    >
                      Offline Play Guide
                    </button>
                  </li>
                </ul>
              </nav>

              <nav className="flex flex-col gap-2" aria-label="Parents and Legal">
                <h2 className="snug-footer-heading">Parents &amp; Legal</h2>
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
    </>
  );
}
