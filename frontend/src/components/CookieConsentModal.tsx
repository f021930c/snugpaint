import { Cookie, ShieldCheck, Sparkles, BookOpen } from 'lucide-react';
import { playCuteClickSound } from '../engine/sounds';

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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cookie-consent-title"
      data-testid="cookie-consent-modal"
    >
      <div className="animate-snug-pop relative w-full max-w-lg overflow-hidden rounded-[2rem] bg-white shadow-2xl ring-2 ring-amber-200/80">
        {/* Playful colourful top header band */}
        <div className="relative bg-gradient-to-r from-amber-100 via-pink-100 to-sky-100 px-6 pt-6 pb-5 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-1 text-xs font-black tracking-wide text-rose-600 shadow-xs ring-1 ring-rose-200">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            PARENTS &amp; GUARDIANS ONLY
          </div>

          <div className="mt-3 flex justify-center">
            <div className="animate-snug-float flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-400 via-orange-400 to-pink-500 text-white shadow-lg ring-4 ring-white">
              <Cookie className="h-9 w-9" />
            </div>
          </div>

          <h2
            id="cookie-consent-title"
            className="mt-3 text-xl sm:text-2xl font-black text-slate-900 leading-tight"
          >
            Cookies &amp; Offline Storage Notice
          </h2>
          <p className="mt-1 text-xs sm:text-sm font-bold text-slate-600">
            Please have a parent or guardian review and accept before colouring.
          </p>
        </div>

        {/* Friendly body */}
        <div className="px-6 py-5 space-y-3.5 text-sm text-slate-700">
          <div className="rounded-2xl bg-emerald-50/90 px-4 py-3 ring-1 ring-emerald-200/80">
            <p className="font-extrabold text-emerald-900">
              100% Kid-Safe &bull; Zero Tracking Cookies
            </p>
            <p className="mt-1 text-xs sm:text-sm leading-relaxed text-emerald-800">
              SnugPaint never uses advertising, analytics, or tracking cookies and never collects personal data from children.
            </p>
          </div>

          <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
            We only use <strong>essential on-device storage</strong> (IndexedDB, Cache Storage, and localStorage) to save your child&rsquo;s coloured drawings on this device and let colouring books work offline.
          </p>

          {/* Animated colourful friendly rounded buttons */}
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                playCuteClickSound();
                onAccept();
              }}
              data-testid="cookie-accept-btn"
              className="animate-snug-gradient group relative inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 via-pink-500 to-violet-500 px-5 py-3.5 text-base font-black text-white shadow-lg shadow-pink-500/25 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-pink-500/35 active:translate-y-0 active:scale-[0.98]"
            >
              <Sparkles className="h-5 w-5 transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110" />
              I&rsquo;m a Parent &mdash; Accept &amp; Start!
            </button>

            <button
              type="button"
              onClick={() => {
                playCuteClickSound();
                onViewPolicy();
              }}
              data-testid="cookie-policy-btn"
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-50 px-4 py-3 text-sm font-extrabold text-sky-800 ring-2 ring-sky-200/90 transition-all duration-200 hover:-translate-y-0.5 hover:bg-sky-100 hover:ring-sky-300 active:translate-y-0 active:scale-[0.98]"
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
