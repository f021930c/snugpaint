import { useRef, useState } from 'react';
import { Check, Download, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import { exportSnugPaintBackup, importSnugPaintBackup } from '../storage/backup';
import { clearAllDrawings } from '../storage/db';
import { playCuteClickSound, playDownloadSound, playMacTrashSound } from '../engine/sounds';
import { PopupHeaderStars, PopupRainbowBar, SnugSwirlSvg } from './PopupChrome';

interface ParentsHubModalProps {
  savedCount: number;
  totalPagesCount: number;
  onDrawingsChanged: () => void;
  onOpenLegalTab: (tab: 'privacy' | 'terms' | 'data') => void;
  onClose: () => void;
}

export function ParentsHubModal({
  savedCount,
  totalPagesCount,
  onDrawingsChanged,
  onOpenLegalTab,
  onClose,
}: ParentsHubModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [status, setStatus] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const handleBackup = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const { count, filename } = await exportSnugPaintBackup();
      playDownloadSound();
      if (count === 0) {
        setStatus({ tone: 'ok', text: `Saved empty backup (${filename}). Paint a picture first to include art!` });
      } else {
        setStatus({
          tone: 'ok',
          text: `Saved ${count} drawing${count === 1 ? '' : 's'} to ${filename}!`,
        });
      }
    } catch {
      setStatus({ tone: 'err', text: 'Could not create backup. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setStatus(null);
    try {
      const { restored, skippedNewer } = await importSnugPaintBackup(file);
      playCuteClickSound();
      onDrawingsChanged();
      const extra = skippedNewer > 0 ? ` (${skippedNewer} newer kept)` : '';
      setStatus({
        tone: 'ok',
        text: `Yay! Restored ${restored} drawing${restored === 1 ? '' : 's'} to My Art!${extra}`,
      });
    } catch (err) {
      setStatus({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Invalid .snugpaint backup file.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleClearAll = async () => {
    setBusy(true);
    try {
      playMacTrashSound();
      await clearAllDrawings();
      onDrawingsChanged();
      setConfirmClearAll(false);
      setStatus({ tone: 'ok', text: 'All saved drawings cleared from this device.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Parents Hub & Backup"
      data-testid="parents-hub-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-snug-pop flex max-h-[90dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-[28px] border-4 border-white bg-[#EAF6FF] shadow-[0_20px_44px_rgba(30,41,59,0.24)]"
      >
        {/* Header */}
        <div
          className="relative flex flex-col items-center gap-2 px-6 pt-5 pb-4 text-center text-white"
          style={{ background: 'linear-gradient(155deg, #38BDF8 0%, #2563EB 100%)' }}
        >
          <PopupHeaderStars />
          <button
            type="button"
            onClick={() => {
              playCuteClickSound();
              onClose();
            }}
            aria-label="Close Parents Hub"
            className="absolute top-3.5 right-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/25 text-white transition hover:bg-white/35 active:scale-90"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="animate-snug-float flex h-14 w-14 items-center justify-center rounded-[18px] bg-white shadow-[0_5px_0_rgba(15,23,42,0.12)]">
            <SnugSwirlSvg size={38} />
          </div>
          <h2 className="snug-myart-title !text-white !text-[28px] [text-shadow:0_2px_0_rgba(15,23,42,0.16)]">
            Parents Hub
          </h2>
          <p className="text-xs font-semibold text-white/95">
            Backup, restore &amp; manage your child&rsquo;s artwork safely offline
          </p>
        </div>

        <PopupRainbowBar />

        {/* Body */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-5 space-y-4">
          {/* Storage Summary Pill */}
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-white bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-700 shadow-xs">
            <span>🎨 {savedCount} Saved Drawing{savedCount === 1 ? '' : 's'}</span>
            <span className="text-slate-300">•</span>
            <span>📦 {totalPagesCount} Offline Pages</span>
          </div>

          {/* Backup & Restore Card */}
          <div className="rounded-[22px] border-2 border-white bg-white p-4 shadow-xs space-y-3">
            <h3 className="snug-footer-heading !text-[21px]">
              One-Tap Backup &amp; Restore
            </h3>
            <p className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed">
              Save all coloured drawings into a single <code className="rounded bg-sky-50 px-1.5 py-0.5 font-bold text-blue-700">.snugpaint</code> file so you can restore them anytime on a new phone or tablet.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleBackup()}
                data-testid="backup-art-btn"
                className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-white bg-[#16A34A] px-4 py-2.5 text-sm font-bold text-white shadow-[0_4px_0_#15803D] transition hover:bg-[#22C55E] active:translate-y-0.5 active:shadow-[0_1px_0_#15803D] disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                Back Up My Art
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  playCuteClickSound();
                  fileInputRef.current?.click();
                }}
                data-testid="restore-art-btn"
                className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-white bg-[#2563EB] px-4 py-2.5 text-sm font-bold text-white shadow-[0_4px_0_#1D4ED8] transition hover:bg-[#3B82F6] active:translate-y-0.5 active:shadow-[0_1px_0_#1D4ED8] disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                Restore Backup
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".snugpaint,.json,application/json"
                onChange={(e) => void handleRestoreFile(e)}
                className="hidden"
              />
            </div>

            {status && (
              <div
                role="status"
                aria-live="polite"
                data-testid="backup-status-msg"
                className={`rounded-2xl px-3.5 py-2 text-xs font-bold ${
                  status.tone === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                    : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                }`}
              >
                {status.text}
              </div>
            )}
          </div>

          {/* Quick Legal Links & Clear All Saved Art */}
          <div className="rounded-[22px] border-2 border-white bg-white p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playCuteClickSound();
                  onClose();
                  onOpenLegalTab('privacy');
                }}
                className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-sky-100"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => {
                  playCuteClickSound();
                  onClose();
                  onOpenLegalTab('terms');
                }}
                className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-sky-100"
              >
                Terms &amp; DMCA
              </button>
              <button
                type="button"
                onClick={() => {
                  playCuteClickSound();
                  onClose();
                  onOpenLegalTab('data');
                }}
                className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-sky-100"
              >
                Data Safety
              </button>
            </div>

            {savedCount > 0 && (
              <div className="pt-2 border-t border-slate-100">
                {!confirmClearAll ? (
                  <button
                    type="button"
                    onClick={() => {
                      playCuteClickSound();
                      setConfirmClearAll(true);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear all saved drawings on this device
                  </button>
                ) : (
                  <div className="flex items-center justify-between gap-2 rounded-2xl bg-rose-50 p-2.5 ring-1 ring-rose-200">
                    <span className="text-xs font-bold text-rose-800">
                      Delete all {savedCount} saved drawings?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(false)}
                        className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-slate-600 shadow-xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleClearAll()}
                        className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-xs font-bold text-white shadow-xs hover:bg-rose-700"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Yes, Clear
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
