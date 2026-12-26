import { ShieldCheck, BookOpen } from 'lucide-react';
import { playCuteClickSound } from '../engine/sounds';
import { FourPointStar, PopupHeaderStars, PopupRainbowBar, SnugSwirlSvg } from './PopupChrome';

export const COOKIE_CONSENT_KEY = 'snugpaint_parent_cookie_consent_v1';

export function hasParentCookieConsent(): boolean {
  try {
    return window.localStorage.getItem(COOKIE_CONSENT_KEY) === 'accepted';
  } catch {
    return true;
  }
}

export function saveParentCookieConsent(): void {
  try {
    window.localStorage.setItem(COOKIE_CONSENT_KEY, 'accepted');
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

interface CookieConsentModalProps {
  onAccept: () => void;
  onViewPolicy: () => void;
}

export function CookieConsentModal({ onAccept, onViewPolicy }: CookieConsentModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cookie-consent-title"
      data-testid="cookie-consent-modal"
    >
      <div className="animate-snug-pop relative w-full max-w-md overflow-hidden rounded-[28px] border-4 border-white bg-white shadow-[0_18px_40px_rgba(30,41,59,0.2)]">
        {/* Sunny sky-to-cobalt header with twinkling stars & SnugPaint swirl badge */}
        <div
          className="relative flex flex-col items-center gap-3 px-6 pt-6 pb-5 text-center text-white"
          style={{ background: 'linear-gradient(155deg, #38BDF8 0%, #2563EB 100%)' }}
        >
          <PopupHeaderStars />

          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1 text-xs font-bold tracking-wide text-blue-700 shadow-xs">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            PARENTS &amp; GUARDIANS ONLY
          </div>

          <div className="animate-snug-float flex h-16 w-16 items-center justify-center rounded-[20px] bg-white shadow-[0_6px_0_rgba(15,23,42,0.12)]">
            <SnugSwirlSvg size={42} />
          </div>

          <h2
            id="cookie-consent-title"
            className="text-[22px] sm:text-[24px] font-bold leading-tight [text-shadow:0_2px_0_rgba(15,23,42,0.14)]"
          >
            Cookies &amp; Offline Storage
          </h2>
          <p className="text-xs sm:text-sm font-medium text-white/90">
            Please have a parent or guardian review and accept before colouring.
          </p>
        </div>

        <PopupRainbowBar />

        {/* Friendly body */}
        <div className="bg-white px-6 py-5 space-y-4 text-center">
          <div className="rounded-2xl bg-emerald-50 px-4 py-3 ring-1 ring-emerald-200/80 text-left">
            <p className="font-bold text-emerald-900 text-sm">
              100% Kid-Safe &bull; Zero Tracking Cookies
            </p>
            <p className="mt-1 text-xs sm:text-sm leading-relaxed text-emerald-800">
              SnugPaint never uses advertising, analytics, or tracking cookies and never collects personal data from children.
            </p>
          </div>

          <p className="text-sm font-medium leading-relaxed text-slate-600">
            We only use <strong>essential on-device storage</strong> (IndexedDB, Cache Storage, and localStorage) so your child&rsquo;s drawings are saved safely and work offline.
          </p>

          {/* Tactile 3D kid-friendly pill buttons */}
          <div className="flex flex-col gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                playCuteClickSound();
                onAccept();
              }}
              data-testid="cookie-accept-btn"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#C2410C] px-6 py-3.5 text-[17px] font-bold text-white shadow-[0_5px_0_#9A3412] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#EA580C] hover:shadow-[0_6px_0_#9A3412] active:translate-y-1 active:shadow-[0_1px_0_#9A3412]"
            >
              <FourPointStar size={20} />
              <span>I&rsquo;m a Parent &mdash; Accept &amp; Start!</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playCuteClickSound();
                onViewPolicy();
              }}
              data-testid="cookie-policy-btn"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-sky-50 px-4 py-2.5 text-sm font-bold text-sky-800 ring-2 ring-sky-200 transition hover:bg-sky-100 active:scale-[0.98]"
            >
              <BookOpen className="h-4 w-4 text-sky-600" />
              Read Privacy, Terms &amp; Cookie Policy
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
