import { useEffect, useState } from 'react';
import { playCelebrationFanfare, playCuteClickSound, playStarPopSound } from '../engine/sounds';

interface FloatingStar {
  id: number;
  leftPct: number;
  delayMs: number;
  durationSec: number;
  size: number;
  color: string;
  popped: boolean;
}

interface ConfettiPiece {
  id: number;
  leftPct: number;
  delayMs: number;
  durationSec: number;
  color: string;
  rot: number;
}

const STAR_COLORS = ['#FACC15', '#FB923C', '#38BDF8', '#4ADE80', '#F472B6', '#A78BFA'];
const CONFETTI_COLORS = ['#FACC15', '#F97316', '#2563EB', '#22C55E', '#EC4899', '#38BDF8'];

function makeStars(): FloatingStar[] {
  return Array.from({ length: 10 }, (_, i) => ({
    id: i,
    leftPct: 8 + ((i * 9.1 + (i % 2) * 4) % 84),
    delayMs: (i % 5) * 280,
    durationSec: 4.8 + (i % 4) * 0.85,
    size: 56 + (i % 3) * 12,
    color: STAR_COLORS[i % STAR_COLORS.length],
    popped: false,
  }));
}

function makeConfetti(): ConfettiPiece[] {
  return Array.from({ length: 28 }, (_, i) => ({
    id: i,
    leftPct: (i * 3.6 + 2) % 98,
    delayMs: (i % 7) * 160,
    durationSec: 2.6 + (i % 4) * 0.45,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    rot: (i * 47) % 360,
  }));
}

export function CelebrationBurst({
  title,
  onClose,
}: {
  title: string;
  onClose: () => void;
}) {
  const [stars, setStars] = useState<FloatingStar[]>(makeStars);
  const [confetti] = useState<ConfettiPiece[]>(makeConfetti);
  const [poppedCount, setPoppedCount] = useState(0);

  useEffect(() => {
    playCelebrationFanfare();
  }, []);

  const popStar = (id: number) => {
    playStarPopSound();
    setStars((prev) => prev.map((s) => (s.id === id ? { ...s, popped: true } : s)));
    setPoppedCount((c) => c + 1);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Amazing Job celebration"
      data-testid="celebration-burst"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-slate-900/40 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      {/* Falling colourful confetti */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden" aria-hidden="true">
        {confetti.map((c) => (
          <span
            key={c.id}
            className="snug-confetti-piece"
            style={{
              left: `${c.leftPct}%`,
              backgroundColor: c.color,
              animationDelay: `${c.delayMs}ms`,
              animationDuration: `${c.durationSec}s`,
              transform: `rotate(${c.rot}deg)`,
            }}
          />
        ))}
      </div>

      {/* Big floating interactive stars kids can pop instantly with their finger! */}
      <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
        {stars.map((s) =>
          s.popped ? null : (
            <button
              key={s.id}
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                popStar(s.id);
              }}
              aria-label="Pop floating star"
              className="snug-float-star pointer-events-auto cursor-pointer border-0 bg-transparent p-1 touch-manipulation active:scale-125"
              style={{
                left: `${s.leftPct}%`,
                width: `${s.size}px`,
                height: `${s.size}px`,
                animationDelay: `${s.delayMs}ms`,
                animationDuration: `${s.durationSec}s`,
              }}
            >
              <svg viewBox="0 0 64 64" className="h-full w-full drop-shadow-md" aria-hidden="true">
                <path
                  d="M32 4 L40 22 L60 24 L45 37 L49 57 L32 47 L15 57 L19 37 L4 24 L24 22 Z"
                  fill={s.color}
                  stroke="#FFFFFF"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                <circle cx="25" cy="31" r="2.8" fill="#1E293B" />
                <circle cx="39" cy="31" r="2.8" fill="#1E293B" />
                <path d="M26 38 Q32 43 38 38" fill="none" stroke="#1E293B" strokeWidth="2.8" strokeLinecap="round" />
              </svg>
            </button>
          ),
        )}
      </div>

      {/* Center Celebration Card */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-snug-pop relative z-20 w-full max-w-[340px] overflow-hidden rounded-[28px] border-4 border-white bg-white text-center shadow-[0_20px_44px_rgba(30,41,59,0.24)]"
      >
        <div
          className="relative flex flex-col items-center gap-2.5 px-6 pt-6 pb-5 text-white"
          style={{ background: 'linear-gradient(155deg, #FACC15 0%, #F97316 100%)' }}
        >
          <div className="animate-snug-float flex h-16 w-16 items-center justify-center rounded-[20px] bg-white text-4xl shadow-[0_6px_0_rgba(15,23,42,0.12)]">
            🌟
          </div>
          <h2 className="text-[25px] font-bold leading-tight [text-shadow:0_2px_0_rgba(15,23,42,0.16)]">
            Amazing Job!
          </h2>
          <p className="text-sm font-semibold text-white/95">
            Saved &ldquo;{title}&rdquo; to your pictures!
          </p>
        </div>

        <div className="flex h-1.5 w-full shrink-0" aria-hidden="true">
          <div className="flex-1 bg-[#FACC15]" />
          <div className="flex-1 bg-[#F97316]" />
          <div className="flex-1 bg-[#22C55E]" />
          <div className="flex-1 bg-[#38BDF8]" />
        </div>

        <div className="flex flex-col items-center gap-4 bg-white px-6 py-5">
          <p className="text-[15.5px] font-medium text-slate-600">
            {poppedCount > 0
              ? `Yay! You popped ${poppedCount} star${poppedCount === 1 ? '' : 's'}! ⭐`
              : 'Tap the floating stars to pop them!'}
          </p>
          <button
            type="button"
            onClick={() => {
              playCuteClickSound();
              onClose();
            }}
            data-testid="celebration-close-btn"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#22C55E] px-6 py-3 text-[18px] font-bold text-white shadow-[0_5px_0_#15803D] transition hover:bg-[#4ADE80] active:translate-y-1 active:shadow-[0_1px_0_#15803D]"
          >
            <span>Yay! Keep Painting!</span>
          </button>
        </div>
      </div>
    </div>
  );
}
