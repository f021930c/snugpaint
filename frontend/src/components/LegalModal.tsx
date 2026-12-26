import { useState } from 'react';
import { Cookie, FileText, ShieldCheck, X } from 'lucide-react';
import { playCuteClickSound } from '../engine/sounds';
import { PopupHeaderStars, PopupRainbowBar, SnugSwirlSvg } from './PopupChrome';

export type LegalTab = 'privacy' | 'terms' | 'data';

interface LegalModalProps {
  onClose: () => void;
  initialTab?: LegalTab;
}

export function LegalModal({ onClose, initialTab = 'privacy' }: LegalModalProps) {
  const [tab, setTab] = useState<LegalTab>(initialTab);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Parents, Privacy, Terms and Cookie Information"
      data-testid="legal-modal"
    >
      <div className="animate-snug-pop flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[28px] border-4 border-white bg-white shadow-[0_18px_40px_rgba(30,41,59,0.2)]">
        {/* Sunny sky-to-cobalt header */}
        <div
          className="relative flex items-center justify-between px-5 py-4 text-white"
          style={{ background: 'linear-gradient(155deg, #38BDF8 0%, #2563EB 100%)' }}
        >
          <PopupHeaderStars />
          <div className="relative z-10 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white shadow-[0_4px_0_rgba(15,23,42,0.12)]">
              <SnugSwirlSvg size={30} />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold leading-tight [text-shadow:0_2px_0_rgba(15,23,42,0.14)]">
                Parents &amp; Legal Info
              </h2>
              <p className="text-xs font-medium text-white/90">
                SnugPaint &bull; Effective December 2026
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playCuteClickSound();
              onClose();
            }}
            aria-label="Close legal info"
            className="relative z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-xs transition hover:bg-white active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <PopupRainbowBar />

        {/* Tabs — centered cleanly: on mobile, Privacy & Terms on row 1, Cookies & Data centered on row 2 */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2 border-b border-slate-200 bg-slate-50/80 px-3 sm:px-5 py-3">
          <div className="flex items-center justify-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                playCuteClickSound();
                setTab('privacy');
              }}
              className={`inline-flex items-center gap-1.5 rounded-2xl px-3 sm:px-4 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap transition active:scale-95 ${
                tab === 'privacy'
                  ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-sm'
                  : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              Privacy &amp; Kids Safety
            </button>
            <button
              type="button"
              onClick={() => {
                playCuteClickSound();
                setTab('terms');
              }}
              className={`inline-flex items-center gap-1.5 rounded-2xl px-3 sm:px-4 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap transition active:scale-95 ${
                tab === 'terms'
                  ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-sm'
                  : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
              }`}
            >
              <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              Terms &amp; Liability
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              playCuteClickSound();
              setTab('data');
            }}
            className={`inline-flex items-center gap-1.5 rounded-2xl px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap transition active:scale-95 ${
              tab === 'data'
                ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-sm'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
            }`}
          >
            <Cookie className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
            Cookies &amp; Data
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto no-scrollbar px-5 py-5 text-sm leading-relaxed text-slate-700 space-y-4 select-text">
          {tab === 'privacy' && (
            <>
              <h3 className="text-base font-black text-slate-900">
                Privacy Policy &amp; Children&rsquo;s Privacy Notice
              </h3>
              <p className="text-xs text-slate-500">
                Applies to the <strong>SnugPaint</strong> web application (<strong>https://colouring.faleiro.uk</strong>) and the <strong>SnugPaint</strong> Android application (<code>uk.faleiro.snugpaint</code>) (&ldquo;the App&rdquo;). Designed for ages 3 and up, including children under parental or legal guardian supervision.
              </p>
              <ul className="list-disc pl-5 space-y-2.5">
                <li>
                  <strong>Zero Personal Data Collection:</strong> SnugPaint does not request, collect, store, process, sell, rent, or share names, email addresses, dates of birth, photos, audio recordings, precise or approximate location, advertising IDs, device fingerprints, or any personally identifiable information (PII) from children or adults.
                </li>
                <li>
                  <strong>No Accounts, No Ads, No Third-Party SDKs:</strong> There is no user registration, no advertising SDKs, no in-app purchases, no third-party analytics, no social media plugins, no chat/messaging, and no behavioural profiling.
                </li>
                <li>
                  <strong>Global Children&rsquo;s Privacy &amp; App Store Compliance:</strong> Because SnugPaint collects zero personal data and includes zero third-party tracking SDKs, it is designed to comply with the <strong>Google Play Families Policy</strong>, <strong>UK Age Appropriate Design Code (Children&rsquo;s Code)</strong>, <strong>UK &amp; EU GDPR</strong>, <strong>US COPPA &amp; CCPA/CPRA</strong>, <strong>Canada PIPEDA</strong>, <strong>Australia Privacy Act</strong>, <strong>Brazil LGPD</strong>, and <strong>India DPDP Act</strong>.
                </li>
                <li>
                  <strong>Safe, Self-Contained Environment:</strong> All illustrations, scripts, sounds, and styling are self-hosted on <strong>colouring.faleiro.uk</strong>. The colouring workspace contains zero external links, zero ads, and zero third-party popups.
                </li>
                <li>
                  <strong>Essential Network Delivery Only:</strong> When the App downloads colouring pages or version checks over HTTPS, standard transport metadata (IP address and requested file URL) is processed transiently by our hosting/CDN strictly to serve files securely and prevent abuse. It is never linked to user identities, profiled, or shared with marketers.
                </li>
                <li>
                  <strong>Parental Rights &amp; Data Deletion:</strong> All coloured artwork stays exclusively on your device. Parents may export drawings (PNG) or erase all local data at any time via browser &ldquo;Clear Site Data&rdquo; or Android App Settings &rarr; Storage &rarr; Clear Data.
                </li>
                <li>
                  <strong>Contact &amp; Privacy Inquiries:</strong> For any privacy questions, parental requests, or regulatory inquiries, please contact us at{' '}
                  <a href="mailto:f021930c@gmail.com" className="font-bold text-orange-600 underline">
                    f021930c@gmail.com
                  </a>
                  . Standalone URL:{' '}
                  <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-sky-700 underline">
                    colouring.faleiro.uk/privacy
                  </a>
                </li>
              </ul>
            </>
          )}

          {tab === 'terms' && (
            <>
              <h3 className="text-base font-black text-slate-900">
                Terms &amp; Conditions, Limitation of Liability &amp; DMCA / Takedown Policy
              </h3>
              <p className="text-xs text-slate-500">
                By accessing or using <strong>SnugPaint</strong> on <strong>colouring.faleiro.uk</strong> or via the Android application (<code>uk.faleiro.snugpaint</code>), a parent or legal guardian agrees to these Terms on behalf of themselves and any child using the App.
              </p>
              <ul className="list-disc pl-5 space-y-2.5">
                <li>
                  <strong>Free &ldquo;As-Is&rdquo; Service &amp; Disclaimer of Warranties:</strong> SnugPaint is provided free of charge on an <em>&ldquo;AS IS&rdquo;</em> and <em>&ldquo;AS AVAILABLE&rdquo;</em> basis without warranties of any kind (express, implied, or statutory), including merchantability, fitness for a particular purpose, non-infringement, or uninterrupted availability.
                </li>
                <li>
                  <strong>Limitation of Liability:</strong> To the maximum extent permitted by applicable law, the operator of <strong>SnugPaint</strong> shall not be liable for any direct, indirect, incidental, special, consequential, exemplary, or punitive damages—including loss of locally saved artwork, browser/OS storage eviction, device incompatibility, or service downtime—arising from use of or inability to use the App. Nothing in these Terms excludes or limits liability that cannot legally be excluded under applicable law (including death or personal injury caused by negligence, or fraud).
                </li>
                <li>
                  <strong>Parental Supervision:</strong> Parents and legal guardians are solely responsible for supervising their child&rsquo;s device usage, screen time, printing, and exported artwork files.
                </li>
                <li>
                  <strong>Local Artwork &amp; Backups:</strong> Coloured drawings are saved strictly in on-device storage. Browsers or operating systems may evict local site data if storage is low. Use the <strong>Save PNG</strong> button to keep permanent copies of favourite drawings.
                </li>
                <li>
                  <strong>Intellectual Property &amp; Acceptable Use:</strong> Illustrations in SnugPaint are provided for personal, family, and non-commercial educational colouring. You agree not to scrape, resell, commercially redistribute, reverse-engineer, overload, or attempt unauthorized access to the server.
                </li>
                <li>
                  <strong>DMCA, Copyright &amp; Content Objections (Notice &amp; Takedown):</strong> We respect intellectual property rights and child-safety standards globally (including the US DMCA 17 U.S.C. &sect; 512 and UK Copyright, Designs and Patents Act 1988). If you believe any illustration or content on SnugPaint infringes your copyright, trademark, or if you have any content objection, please email{' '}
                  <a href="mailto:f021930c@gmail.com" className="font-bold text-orange-600 underline">
                    f021930c@gmail.com
                  </a>{' '}
                  with: (1) the specific page URL or illustration title, (2) a description of your claim or objection, and (3) your contact details and good-faith statement of authority. Valid requests are reviewed and removed promptly (typically within 48–72 hours).
                </li>
                <li>
                  <strong>Governing Law, Severability &amp; Updates:</strong> These Terms are governed by the laws of England and Wales, without prejudice to mandatory consumer or child-protection rights in your country of residence. If any provision is held unenforceable, the remaining provisions stay in full effect. Continued use after updates constitutes parental acceptance. Standalone URL:{' '}
                  <a href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-sky-700 underline">
                    colouring.faleiro.uk/terms
                  </a>
                </li>
              </ul>
            </>
          )}

          {tab === 'data' && (
            <>
              <h3 className="text-base font-black text-slate-900">
                Cookie Policy, Android Permissions &amp; Google Play Data Safety Disclosure
              </h3>
              <p>
                SnugPaint uses <strong>zero advertising, analytics, or tracking cookies</strong> and collects <strong>zero personal data</strong>. We only use strictly necessary on-device storage so drawings are saved safely and colouring books work offline:
              </p>
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-100 text-slate-800">
                    <tr>
                      <th className="px-3.5 py-2.5 font-extrabold">Item / Permission</th>
                      <th className="px-3.5 py-2.5 font-extrabold">Purpose &amp; Location</th>
                      <th className="px-3.5 py-2.5 font-extrabold">Sent to Server?</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-800">Child&rsquo;s coloured drawings &amp; previews</td>
                      <td className="px-3.5 py-2.5">On-device IndexedDB only (auto-resume progress)</td>
                      <td className="px-3.5 py-2.5 font-extrabold text-emerald-700">Never</td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-800">Offline colouring pages &amp; app files</td>
                      <td className="px-3.5 py-2.5">IndexedDB &amp; Service Worker Cache for offline play</td>
                      <td className="px-3.5 py-2.5">Read-only download from colouring.faleiro.uk</td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-800">Parent notice acceptance &amp; version</td>
                      <td className="px-3.5 py-2.5">On-device <code>localStorage</code> only</td>
                      <td className="px-3.5 py-2.5 font-extrabold text-emerald-700">Never</td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-800">Android Internet &amp; Gallery Save</td>
                      <td className="px-3.5 py-2.5">Downloads colouring sheets &amp; saves PNG to <code>Pictures/SnugPaint/</code> only when you tap Save</td>
                      <td className="px-3.5 py-2.5 font-extrabold text-emerald-700">Never uploaded</td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-800">Ad / analytics / tracking cookies</td>
                      <td className="px-3.5 py-2.5">Not used anywhere in SnugPaint</td>
                      <td className="px-3.5 py-2.5 font-extrabold text-emerald-700">None</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-500">
                <strong>Deleting Local Data:</strong> Clear all locally stored drawings and cached sheets anytime via browser &ldquo;Clear Site Data&rdquo; for <code>colouring.faleiro.uk</code> or Android Settings &rarr; Apps &rarr; SnugPaint &rarr; Storage &rarr; Clear Data. Questions or objections? Email{' '}
                <a href="mailto:f021930c@gmail.com" className="font-bold text-orange-600 underline">
                  f021930c@gmail.com
                </a>
                . Standalone URL:{' '}
                <a href="/cookies" target="_blank" rel="noopener noreferrer" className="font-semibold text-sky-700 underline">
                  colouring.faleiro.uk/cookies
                </a>
              </p>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-5 py-3">
          <a
            href="mailto:f021930c@gmail.com"
            className="text-xs font-bold text-slate-500 hover:text-orange-600 underline"
          >
            Contact: f021930c@gmail.com
          </a>
          <button
            type="button"
            onClick={() => {
              playCuteClickSound();
              onClose();
            }}
            className="rounded-full bg-[#F97316] px-6 py-2.5 text-sm font-bold text-white shadow-[0_4px_0_#C2410C] transition hover:-translate-y-0.5 hover:bg-[#FB923C] active:translate-y-1 active:shadow-[0_1px_0_#C2410C]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
