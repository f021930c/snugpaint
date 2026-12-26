import { useEffect, useRef, useState } from 'react';
import { Lock, X } from 'lucide-react';
import { playCuteClickSound } from '../engine/sounds';
import { PopupHeaderStars, PopupRainbowBar, SnugSwirlSvg } from './PopupChrome';

interface ParentGateModalProps {
  onUnlocked: () => void;
  onClose: () => void;
}

interface MathChallenge {
  a: number;
  b: number;
  answer: number;
  choices: number[];
}

function createChallenge(): MathChallenge {
  const a = 2 + Math.floor(Math.random() * 6); // 2..7
  const b = 2 + Math.floor(Math.random() * 5); // 2..6
  const answer = a + b;
  const set = new Set<number>([answer]);
  while (set.size < 3) {
    const offset = (Math.random() > 0.5 ? 1 : -1) * (1 + Math.floor(Math.random() * 3));
    const decoy = Math.max(2, answer + offset);
    if (decoy !== answer) set.add(decoy);
  }
  const choices = Array.from(set).sort(() => Math.random() - 0.5);
  return { a, b, answer, choices };
}

export function ParentGateModal({ onUnlocked, onClose }: ParentGateModalProps) {
  const [challenge, setChallenge] = useState<MathChallenge>(createChallenge);
  const [wrongShake, setWrongShake] = useState(false);
  const [holdPct, setHoldPct] = useState(0);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);

  const stopHold = () => {
    if (holdTimerRef.current) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldPct(0);
  };

  useEffect(() => () => stopHold(), []);

  const startHold = () => {
    stopHold();
    holdStartRef.current = performance.now();
    holdTimerRef.current = window.setInterval(() => {
      const elapsed = performance.now() - holdStartRef.current;
      const pct = Math.min(100, (elapsed / 2000) * 100);
      setHoldPct(pct);
      if (pct >= 100) {
        stopHold();
        playCuteClickSound();
        onUnlocked();
      }
    }, 30);
  };

  const handleAnswer = (val: number) => {
    if (val === challenge.answer) {
      playCuteClickSound();
      onUnlocked();
    } else {
      setWrongShake(true);
      window.setTimeout(() => {
        setWrongShake(false);
        setChallenge(createChallenge());
      }, 420);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Parents Only Gate"
      data-testid="parent-gate-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`animate-snug-pop w-full max-w-[350px] overflow-hidden rounded-[28px] border-4 border-white bg-white text-center shadow-[0_20px_44px_rgba(30,41,59,0.22)] ${
          wrongShake ? 'snug-voice-anim-off' : ''
        }`}
      >
        <div
          className="relative flex flex-col items-center gap-2.5 px-6 pt-6 pb-5 text-white"
          style={{ background: 'linear-gradient(155deg, #38BDF8 0%, #2563EB 100%)' }}
        >
          <PopupHeaderStars />
          <button
            type="button"
            onClick={() => {
              playCuteClickSound();
              onClose();
            }}
            aria-label="Close parent gate"
            className="absolute top-3.5 right-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/25 text-white transition hover:bg-white/35 active:scale-90"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="animate-snug-float flex h-15 w-15 items-center justify-center rounded-[20px] bg-white shadow-[0_6px_0_rgba(15,23,42,0.12)]">
            <SnugSwirlSvg size={40} />
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-0.5 text-xs font-bold tracking-wide uppercase">
            <Lock className="h-3.5 w-3.5" />
            Parents Only
          </span>
          <h2 className="snug-myart-title !text-white !text-[28px] [text-shadow:0_2px_0_rgba(15,23,42,0.16)]">
            Quick Parent Check
          </h2>
        </div>

        <PopupRainbowBar />

        <div className="flex flex-col items-center gap-4 bg-[#EAF6FF] px-6 py-5">
          <p className="text-[17px] font-bold text-slate-800">
            What is {challenge.a} + {challenge.b}?
          </p>

          <div className="grid w-full grid-cols-3 gap-2.5">
            {challenge.choices.map((choice) => (
              <button
                key={choice}
                type="button"
                data-testid={`parent-gate-ans-${choice}`}
                onClick={() => handleAnswer(choice)}
                className="flex h-13 items-center justify-center rounded-2xl border-2 border-white bg-[#2563EB] text-xl font-bold text-white shadow-[0_4px_0_#1D4ED8] transition hover:bg-[#3B82F6] active:translate-y-1 active:shadow-[0_1px_0_#1D4ED8]"
              >
                {choice}
              </button>
            ))}
          </div>

          <div className="flex w-full items-center gap-2 text-xs font-semibold text-slate-500">
            <span className="h-px flex-1 bg-slate-300" />
            <span>or</span>
            <span className="h-px flex-1 bg-slate-300" />
          </div>

          <button
            type="button"
            onPointerDown={startHold}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            data-testid="parent-gate-hold-btn"
            className="relative w-full overflow-hidden rounded-full border-2 border-white bg-white px-4 py-3 text-sm font-bold text-[#1E3A8A] shadow-[0_4px_0_#BFDBFE] active:scale-[0.98]"
          >
            <span
              className="pointer-events-none absolute inset-y-0 left-0 bg-[#FACC15]/70 transition-[width] duration-75"
              style={{ width: `${holdPct}%` }}
            />
            <span className="relative z-10">
              {holdPct > 0 ? 'Keep holding…' : 'Press & Hold for 2 Seconds'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
