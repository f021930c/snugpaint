import { useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  isSoundMuted,
  playBackSound,
  playCuteClickSound,
  toggleSoundMuted,
} from '../engine/sounds';

const SPARKLE_COLORS = ['#FACC15', '#2563EB', '#22C55E', '#38BDF8', '#F97316'];

function burstSparkles(el: HTMLButtonElement | null) {
  if (!el || typeof document === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const rect = el.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
    const dist = 32 + Math.random() * 20;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.classList.add('snug-click-sparkle');
    svg.style.left = `${cx - 7}px`;
    svg.style.top = `${cy - 7}px`;
    svg.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
    svg.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z');
    path.setAttribute('fill', SPARKLE_COLORS[i % SPARKLE_COLORS.length]);
    svg.appendChild(path);
    document.body.appendChild(svg);
    window.setTimeout(() => svg.remove(), 580);
  }
}

interface CuteBackButtonProps {
  onClick: () => void | Promise<void>;
  ariaLabel?: string;
  testId?: string;
  size?: 'sm' | 'md';
}

export function CuteBackButton({
  onClick,
  ariaLabel = 'Go back',
  testId,
  size = 'md',
}: CuteBackButtonProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);

  return (
    <div className="snug-back-wrap relative inline-flex shrink-0 items-center justify-center">
      <button
        ref={btnRef}
        type="button"
        onClick={() => {
          playBackSound();
          burstSparkles(btnRef.current);
          void onClick();
        }}
        aria-label={ariaLabel}
        data-testid={testId}
        className={`snug-back-btn ${
          size === 'sm' ? 'h-10 w-10 sm:h-12 sm:w-12 rounded-[16px] sm:rounded-[18px]' : 'h-12 w-12 sm:h-14 sm:w-14 rounded-[18px] sm:rounded-[20px]'
        }`}
      >
        <svg
          className={`snug-back-arrow ${size === 'sm' ? 'h-5 w-5 sm:h-6 sm:w-6' : 'h-6 w-6 sm:h-7 sm:w-7'}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M19 12H5" />
          <path d="M12 19l-7-7 7-7" />
        </svg>

        <svg className="snug-hover-star s1" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#FACC15" />
        </svg>
        <svg className="snug-hover-star s2" width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#38BDF8" />
        </svg>
      </button>
      <span className="snug-back-tooltip hidden sm:inline-block" aria-hidden="true">
        Back
      </span>
    </div>
  );
}

interface CuteHistoryButtonProps {
  kind: 'undo' | 'redo';
  disabled: boolean;
  onClick: () => void;
}

export function CuteHistoryButton({ kind, disabled, onClick }: CuteHistoryButtonProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const isUndo = kind === 'undo';

  const handlePress = () => {
    if (disabled) return;
    const el = btnRef.current;
    if (el) {
      el.classList.remove('is-spinning');
      void el.offsetWidth;
      el.classList.add('is-spinning');
      window.setTimeout(() => el.classList.remove('is-spinning'), 490);
      burstSparkles(el);
    }
    onClick();
  };

  return (
    <div className="snug-back-wrap relative inline-flex shrink-0 items-center justify-center">
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        onClick={handlePress}
        aria-label={isUndo ? 'Undo' : 'Redo'}
        data-testid={isUndo ? 'undo-btn' : 'redo-btn'}
        className={`snug-hist-btn ${isUndo ? 'snug-btn-undo' : 'snug-btn-redo'} h-10 w-10 sm:h-12 sm:w-12 md:w-auto md:px-4 rounded-[16px] sm:rounded-[18px]`}
      >
        {isUndo ? (
          <>
            <svg
              className="snug-hist-icon h-5 w-5 sm:h-6 sm:w-6 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 14L4 9l5-5" />
              <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
            </svg>
            <span className="hidden md:inline text-[17px] font-bold leading-none">Undo</span>
          </>
        ) : (
          <>
            <span className="hidden md:inline text-[17px] font-bold leading-none">Redo</span>
            <svg
              className="snug-hist-icon h-5 w-5 sm:h-6 sm:w-6 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M15 14l5-5-5-5" />
              <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
            </svg>
          </>
        )}

        <svg className="snug-hover-star s1" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#FACC15" />
        </svg>
        <svg className="snug-hover-star s2" width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z"
            fill={isUndo ? '#38BDF8' : '#F97316'}
          />
        </svg>
      </button>
      {!disabled && (
        <span className="snug-help-tooltip hidden md:inline-block" aria-hidden="true">
          {isUndo ? 'Go back a step' : 'Bring it back'}
        </span>
      )}
    </div>
  );
}

export function SnugSwirlSvg({ size = 42 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 148 148" aria-hidden="true">
      <path
        fill="#2563EB"
        d="M76 34 C96 34, 114 50, 108 68 C104 80, 92 82, 86 90 C80 98, 62 96, 56 80 C50 62, 58 34, 76 34 Z"
      />
      <path fill="none" stroke="#2563EB" strokeWidth="24" strokeLinecap="round" d="M 96 28 A 54 54 0 1 0 116 102" />
      <path fill="none" stroke="#F97316" strokeWidth="15" strokeLinecap="round" d="M 74 34 A 44 44 0 1 0 116 92" />
      <path fill="none" stroke="#FACC15" strokeWidth="14" strokeLinecap="round" d="M 74 47 A 33 33 0 1 0 107 88" />
      <path fill="none" stroke="#22C55E" strokeWidth="13" strokeLinecap="round" d="M 74 59 A 22 22 0 1 0 98 84" />
    </svg>
  );
}

export function FourPointStar({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" />
    </svg>
  );
}

export function PopupHeaderStars() {
  return (
    <>
      <svg
        className="snug-twinkle-star"
        style={{ top: 18, left: 26, width: 18, height: 18, animationDelay: '0s' }}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#FACC15" />
      </svg>
      <svg
        className="snug-twinkle-star"
        style={{ top: 28, right: 28, width: 15, height: 15, animationDelay: '0.8s' }}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#FEF08A" />
      </svg>
      <svg
        className="snug-twinkle-star"
        style={{ bottom: 20, left: 42, width: 12, height: 12, animationDelay: '1.4s' }}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#FFFFFF" />
      </svg>
    </>
  );
}

export function PopupRainbowBar() {
  return (
    <div className="flex w-full h-[6px] shrink-0" aria-hidden="true">
      <div className="flex-1 bg-[#FACC15]" />
      <div className="flex-1 bg-[#F97316]" />
      <div className="flex-1 bg-[#22C55E]" />
      <div className="flex-1 bg-[#38BDF8]" />
    </div>
  );
}

/**
 * Big, unmistakable Speaker toggle (Sound On / Muted) for parents in quiet places.
 */
export function SoundToggleButton({ compact = false }: { compact?: boolean }) {
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());

  const handleToggle = () => {
    const nextMuted = toggleSoundMuted();
    setMuted(nextMuted);
    if (!nextMuted) {
      playCuteClickSound();
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={muted ? 'Turn sound on' : 'Mute sound'}
      aria-pressed={muted}
      title={muted ? 'Sound Muted — tap to unmute' : 'Sound On — tap to mute'}
      data-testid="sound-toggle-btn"
      className={`inline-flex shrink-0 items-center justify-center border-2 border-white transition-transform duration-150 hover:scale-105 active:translate-y-0.5 active:scale-95 ${
        compact
          ? 'h-9 w-9 sm:h-11 sm:w-11 rounded-xl sm:rounded-2xl'
          : 'h-11 w-11 sm:h-12 sm:w-12 rounded-2xl'
      } ${
        muted
          ? 'bg-slate-200 text-slate-500 shadow-[0_3px_0_#94A3B8]'
          : 'bg-[#22C55E] text-white shadow-[0_3px_0_#15803D] hover:bg-[#4ADE80]'
      }`}
    >
      {muted ? (
        <VolumeX className={compact ? 'h-4 w-4 sm:h-5 sm:w-5' : 'h-5 w-5 sm:h-6 sm:w-6'} />
      ) : (
        <Volume2 className={compact ? 'h-4 w-4 sm:h-5 sm:w-5' : 'h-5 w-5 sm:h-6 sm:w-6'} />
      )}
    </button>
  );
}
