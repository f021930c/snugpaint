import { useState } from 'react';
import { Cookie, FileText, ShieldCheck, X } from 'lucide-react';
import { playCuteClickSound } from '../engine/sounds';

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
      <div className="animate-snug-pop flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[2rem] bg-white shadow-2xl ring-1 ring-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-amber-50 via-rose-50 to-sky-50 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 shadow-xs">
              <ShieldCheck className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 leading-tight">
                Parents &amp; Legal Info
              </h2>
              <p className="text-xs font-semibold text-slate-500">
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
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-700 shadow-xs ring-1 ring-slate-200 transition hover:bg-slate-100 active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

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
                Applies to the <strong>SnugPaint</strong> web application (<strong>colouring.faleiro.uk</strong>) and the <strong>SnugPaint</strong> Android application (<code>uk.faleiro.snugpaint</code>) (&ldquo;the App&rdquo;). Designed for children aged 3–7 under parental or guardian supervision.
              </p>
              <ul className="list-disc pl-5 space-y-2.5">
                <li>
                  <strong>Zero Personal Data Collection:</strong> SnugPaint does not request, collect, store, process, sell, or share names, email addresses, dates of birth, photos, device identifiers, location data, or any other personally identifiable information (PII) from children or parents.
                </li>
                <li>
                  <strong>No Accounts, No Ads, No Third-Party Trackers:</strong> There is no user registration, no advertising SDKs, no in-app purchases, no third-party analytics, no social media widgets, and no cross-site tracking or behavioural profiling.
                </li>
                <li>
                  <strong>Children&rsquo;s Privacy Standards:</strong> By collecting zero personal information, SnugPaint is built to align with the UK Age Appropriate Design Code (Children&rsquo;s Code), UK &amp; EU GDPR, and US COPPA principles.
                </li>
                <li>
                  <strong>Safe, Self-Contained Environment:</strong> All illustrations, scripts, and styling are served directly from <strong>colouring.faleiro.uk</strong>. The colouring workspace contains no outbound links, ads, or external popups.
                </li>
                <li>
                  <strong>Essential Infrastructure Requests:</strong> When your device fetches colouring pages or app updates over the internet, standard HTTP transport metadata (such as IP address and requested asset URL) is transiently handled by the hosting and CDN infrastructure strictly to deliver content securely and prevent abuse. This data is never used for advertising or user profiling.
                </li>
                <li>
                  <strong>Parental Control:</strong> Because all artwork stays exclusively on your own device, parents maintain complete control and can export or delete saved drawings at any time directly from the device.
                </li>
              </ul>
            </>
          )}

          {tab === 'terms' && (
            <>
              <h3 className="text-base font-black text-slate-900">
                Terms &amp; Conditions and Limitation of Liability
              </h3>
              <p className="text-xs text-slate-500">
                By accessing or using <strong>SnugPaint</strong> on <strong>colouring.faleiro.uk</strong> or via the Android app, a parent or legal guardian agrees to these terms on behalf of themselves and any child using the App.
              </p>
              <ul className="list-disc pl-5 space-y-2.5">
                <li>
                  <strong>Free &ldquo;As-Is&rdquo; Service:</strong> SnugPaint is provided free of charge on an <em>&ldquo;AS IS&rdquo;</em> and <em>&ldquo;AS AVAILABLE&rdquo;</em> basis without warranties of any kind, whether express or implied, including uninterrupted availability, error-free operation, or fitness for a particular purpose.
                </li>
                <li>
                  <strong>Limitation of Liability:</strong> To the fullest extent permitted by applicable law, the operator of <strong>SnugPaint</strong> (<strong>colouring.faleiro.uk</strong>) shall not be liable for any direct, indirect, incidental, special, consequential, or punitive damages—including loss of locally saved artwork, browser storage eviction, device compatibility issues, or temporary service unavailability—arising out of your use of or inability to use the App. Nothing in these terms limits or excludes liability that cannot legally be excluded under applicable law (such as death or personal injury caused by negligence, or fraud).
                </li>
                <li>
                  <strong>Parental Supervision:</strong> Parents and guardians are solely responsible for supervising their child&rsquo;s device use, screen time, and any exported artwork files saved to the device.
                </li>
                <li>
                  <strong>Local Artwork &amp; Backups:</strong> Coloured drawings are stored strictly on your device in local browser/app storage. Operating systems or browsers (especially Safari) may automatically evict local site data when storage is low or if the site is not installed to the Home Screen. Use the <strong>Save PNG</strong> button to keep permanent copies of favourite drawings.
                </li>
                <li>
                  <strong>Artwork Licence &amp; Acceptable Use:</strong> Colouring illustrations in SnugPaint are provided for personal, family, and non-commercial educational colouring. You agree not to scrape, redistribute commercially, abuse, overload, or attempt unauthorized access to the hosting infrastructure.
                </li>
                <li>
                  <strong>Changes to the App or Terms:</strong> We may add new colouring pages, improve features, or update these terms from time to time. Continued use of the App after updates indicates acceptance by the parent or guardian.
                </li>
              </ul>
            </>
          )}

          {tab === 'data' && (
            <>
              <h3 className="text-base font-black text-slate-900">
                Cookie Policy &amp; Local Storage Disclosure
              </h3>
              <p>
                SnugPaint uses <strong>zero advertising, analytics, or tracking cookies</strong>. We only use strictly essential on-device browser storage so your child&rsquo;s drawings are saved safely and colouring pages work without an internet connection:
              </p>
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-100 text-slate-800">
                    <tr>
                      <th className="px-3.5 py-2.5 font-extrabold">Storage Item</th>
                      <th className="px-3.5 py-2.5 font-extrabold">Purpose &amp; Location</th>
                      <th className="px-3.5 py-2.5 font-extrabold">Sent to Server?</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-800">Child&rsquo;s coloured drawings &amp; previews</td>
                      <td className="px-3.5 py-2.5">Saved locally in on-device IndexedDB so children can resume colouring</td>
                      <td className="px-3.5 py-2.5 font-extrabold text-emerald-700">Never</td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-800">Offline colouring pages &amp; app files</td>
                      <td className="px-3.5 py-2.5">Cached in IndexedDB &amp; Service Worker Cache for offline use</td>
                      <td className="px-3.5 py-2.5">Read-only download from colouring.faleiro.uk</td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-800">Parent notice acceptance &amp; app version</td>
                      <td className="px-3.5 py-2.5">Stored in on-device <code>localStorage</code> to remember consent &amp; refresh updates</td>
                      <td className="px-3.5 py-2.5 font-extrabold text-emerald-700">Never</td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-800">Advertising, analytics &amp; tracking cookies</td>
                      <td className="px-3.5 py-2.5">Not used anywhere in SnugPaint</td>
                      <td className="px-3.5 py-2.5 font-extrabold text-emerald-700">None</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-500">
                <strong>Managing or Deleting Local Data:</strong> Parents can clear all locally stored drawings, cached colouring sheets, and preferences at any time through your browser&rsquo;s &ldquo;Clear Site Data&rdquo; settings for <code>colouring.faleiro.uk</code> or Android App Settings &rarr; Storage &rarr; Clear Data.
              </p>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-100 bg-slate-50/70 px-5 py-3">
          <button
            type="button"
            onClick={() => {
              playCuteClickSound();
              onClose();
            }}
            className="rounded-2xl bg-slate-900 px-5 py-2.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-slate-800 active:scale-95"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
