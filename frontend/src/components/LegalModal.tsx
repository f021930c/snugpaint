import { useState } from 'react';
import { Database, FileText, ShieldCheck, X } from 'lucide-react';

interface LegalModalProps {
  onClose: () => void;
}

type Tab = 'privacy' | 'terms' | 'data';

export function LegalModal({ onClose }: LegalModalProps) {
  const [tab, setTab] = useState<Tab>('privacy');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Legal, Privacy and Data Information"
      data-testid="legal-modal"
    >
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-emerald-600" />
            <h2 className="text-lg sm:text-xl font-black text-slate-900">Parents &amp; Legal Info</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal info"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('privacy')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-bold whitespace-nowrap ${
              tab === 'privacy' ? 'bg-orange-500 text-white shadow-xs' : 'bg-white text-slate-700 ring-1 ring-slate-200'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            Privacy &amp; Kids Safety
          </button>
          <button
            type="button"
            onClick={() => setTab('terms')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-bold whitespace-nowrap ${
              tab === 'terms' ? 'bg-orange-500 text-white shadow-xs' : 'bg-white text-slate-700 ring-1 ring-slate-200'
            }`}
          >
            <FileText className="h-4 w-4" />
            Terms &amp; Liability
          </button>
          <button
            type="button"
            onClick={() => setTab('data')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-bold whitespace-nowrap ${
              tab === 'data' ? 'bg-orange-500 text-white shadow-xs' : 'bg-white text-slate-700 ring-1 ring-slate-200'
            }`}
          >
            <Database className="h-4 w-4" />
            Data Collection
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 text-sm leading-relaxed text-slate-700 space-y-4 select-text">
          {tab === 'privacy' && (
            <>
              <h3 className="text-base font-black text-slate-900">
                Privacy Policy &amp; Children&rsquo;s Privacy Notice
              </h3>
              <p className="text-xs text-slate-500">
                Applies to <strong>SnugPaint</strong> at <strong>colouring.faleiro.uk</strong> (&ldquo;the App&rdquo;). Designed for children aged 3–7 under parental supervision.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong>Zero Personal Data Collected:</strong> We do not ask for, collect, store, or share names, email addresses, ages, photos, locations, or any personally identifiable information (PII) from children or parents.
                </li>
                <li>
                  <strong>No Accounts, No Ads, No Trackers:</strong> There is no user registration, no advertising, no in-app purchases, no third-party analytics, no social media plugins, and no behavioural profiling.
                </li>
                <li>
                  <strong>Children&rsquo;s Privacy Alignment:</strong> Because we knowingly collect zero personal data from any user, the App is designed to align with the UK Age Appropriate Design Code (Children&rsquo;s Code), UK/EU GDPR, and US COPPA principles.
                </li>
                <li>
                  <strong>No External Links in Kid Areas:</strong> The colouring workspace contains no outbound links or popups. All fonts, icons, and scripts are self-hosted on this server.
                </li>
                <li>
                  <strong>Standard Server Access Logs:</strong> Like any web server, our hosting infrastructure may temporarily process standard technical request metadata (such as IP address and requested file path) strictly to deliver the application and maintain security. Logs are not used to profile users and are not sold or shared with marketers.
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
                By accessing or using <strong>colouring.faleiro.uk</strong>, a parent or legal guardian agrees to these terms on behalf of themselves and any child using the App.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong>Free &ldquo;As-Is&rdquo; Service:</strong> This App is provided completely free of charge on an <em>&ldquo;AS IS&rdquo;</em> and <em>&ldquo;AS AVAILABLE&rdquo;</em> basis, without warranties of any kind (express or implied), including uninterrupted availability, error-free operation, or fitness for a particular purpose.
                </li>
                <li>
                  <strong>Limitation of Liability:</strong> To the maximum extent permitted by applicable law, the operator and creator of <strong>colouring.faleiro.uk</strong> shall not be liable for any direct, indirect, incidental, special, consequential, or punitive damages—including loss of locally saved drawings, device storage eviction, or service downtime—arising out of or related to your use of or inability to use the App. Nothing in these terms excludes liability that cannot be excluded under applicable law (such as death or personal injury caused by negligence or fraud).
                </li>
                <li>
                  <strong>Parental Supervision:</strong> Parents and guardians are responsible for supervising their child&rsquo;s device usage, screen time, and any exported artwork files.
                </li>
                <li>
                  <strong>Local Artwork &amp; Backups:</strong> Coloured drawings are saved solely in your device&rsquo;s local browser storage. Browsers (especially Safari) may automatically clear local site data if storage is low or the site is not added to the Home Screen. Please use the Export (PNG) button to keep permanent copies of drawings you care about.
                </li>
                <li>
                  <strong>Intellectual Property &amp; Acceptable Use:</strong> Bundled starter illustrations are original artwork provided for personal, home, and educational colouring. Do not attempt to abuse, overload, or gain unauthorized access to the server or admin area.
                </li>
              </ul>
            </>
          )}

          {tab === 'data' && (
            <>
              <h3 className="text-base font-black text-slate-900">
                Data Collection &amp; Local Storage Disclosure
              </h3>
              <p>
                Transparency matters. Here is the exact breakdown of what data exists and where it lives:
              </p>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-100 text-slate-800">
                    <tr>
                      <th className="px-3 py-2 font-bold">Item</th>
                      <th className="px-3 py-2 font-bold">Where Stored</th>
                      <th className="px-3 py-2 font-bold">Sent to Server?</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="px-3 py-2">Child&rsquo;s coloured drawings &amp; progress</td>
                      <td className="px-3 py-2">On-device IndexedDB only</td>
                      <td className="px-3 py-2 font-bold text-emerald-700">Never</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2">Downloaded colouring sheets (for offline use)</td>
                      <td className="px-3 py-2">On-device IndexedDB &amp; Service Worker Cache</td>
                      <td className="px-3 py-2">Read-only download from colouring.faleiro.uk</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2">Personal info, analytics, ad cookies</td>
                      <td className="px-3 py-2">None</td>
                      <td className="px-3 py-2 font-bold text-emerald-700">None collected</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2">Admin login cookie (site owner only)</td>
                      <td className="px-3 py-2">HttpOnly cookie on /admin only</td>
                      <td className="px-3 py-2">Only when owner logs into /admin</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-500">
                <strong>Deleting Local Data:</strong> You can erase all locally stored drawings and cached sheets at any time via your browser&rsquo;s &ldquo;Clear Site Data&rdquo; setting for <code>colouring.faleiro.uk</code>.
              </p>
            </>
          )}

          <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900 border border-amber-200">
            <strong>Note for Site Owner:</strong> These policies are carefully drafted for a free, zero-data children&rsquo;s web application, but they are provided for convenience and do not constitute formal legal advice from a qualified solicitor.
          </p>
        </div>
      </div>
    </div>
  );
}
