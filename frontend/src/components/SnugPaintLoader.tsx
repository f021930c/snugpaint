import { useEffect, useRef } from 'react';

interface SnugPaintLoaderProps {
  /** Accessible status text (also used for automated E2E readiness checks) */
  srLabel?: string;
  /** Compact variant for inside category views or canvas overlay */
  compact?: boolean;
}

const PALETTE = ['#2563EB', '#F97316', '#FACC15', '#22C55E', '#38BDF8'];

const LOADING_CHARS = [
  { ch: 'L', cls: 'c1' },
  { ch: 'o', cls: 'c2' },
  { ch: 'a', cls: 'c3' },
  { ch: 'd', cls: 'c4' },
  { ch: 'i', cls: 'c5' },
  { ch: 'n', cls: 'c6' },
  { ch: 'g', cls: 'c7' },
  { ch: '.', cls: 'd1' },
  { ch: '.', cls: 'd2' },
  { ch: '.', cls: 'd3' },
];

interface TrailDot {
  x: number;
  y: number;
  color: string;
  life: number;
  radius: number;
}

interface Glitter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  decay: number;
  rot: number;
  rotSpeed: number;
  isStar: boolean;
}

/**
 * Speed-optimized animated SnugPaint swirl + rainbow wave "Loading..." + 60fps canvas sparkles.
 * Zero external network calls, zero per-frame layout reflows, clean rAF teardown on unmount.
 */
export function SnugPaintLoader({ srLabel = 'Opening page…', compact = false }: SnugPaintLoaderProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const swirlRef = useRef<HTMLDivElement | null>(null);
  const burstRef = useRef<((x: number, y: number) => void) | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const swirl = swirlRef.current;
    if (!stage || !canvas || !swirl) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let W = 0;
    let H = 0;
    let cx = 0;
    let cy = 0;
    let scale = 1;

    const measure = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = stage.clientWidth || 300;
      H = stage.clientHeight || 300;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const sRect = stage.getBoundingClientRect();
      const bRect = swirl.getBoundingClientRect();
      cx = bRect.left - sRect.left + bRect.width / 2;
      cy = bRect.top - sRect.top + bRect.height / 2;
      scale = (bRect.width || 148) / 148;
    };

    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(stage);
    window.addEventListener('resize', measure);

    const trailPoints: TrailDot[] = [];
    const glitters: Glitter[] = [];

    const spawnGlitter = (x: number, y: number, burst = false) => {
      const count = burst ? 18 : 1;
      for (let i = 0; i < count; i++) {
        if (glitters.length >= 90) glitters.shift();
        const angle = Math.random() * Math.PI * 2;
        const speed = burst ? 1.8 + Math.random() * 3.8 : 0.4 + Math.random() * 1.3;
        glitters.push({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 8,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (burst ? 0.7 : 0.25),
          size: burst ? 4.5 + Math.random() * 6 : 3.2 + Math.random() * 4.8,
          color: PALETTE[(Math.random() * PALETTE.length) | 0],
          life: 1,
          decay: burst ? 0.018 + Math.random() * 0.015 : 0.022 + Math.random() * 0.016,
          rot: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 0.14,
          isStar: Math.random() > 0.3,
        });
      }
    };

    burstRef.current = (x: number, y: number) => spawnGlitter(x, y, true);

    const drawFourPointStar = (x: number, y: number, r: number, rot: number, color: string, alpha: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      const inner = r * 0.32;
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? r : inner;
        const a = (i * Math.PI) / 4;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const startTime = performance.now();
    const SPIN_PERIOD_MS = 8000;
    let rafId = 0;

    const emitters = [
      { r: 56, offset: 0.65, color: '#2563EB' },
      { r: 46, offset: 2.35, color: '#F97316' },
      { r: 35, offset: 4.1, color: '#FACC15' },
      { r: 24, offset: 5.3, color: '#22C55E' },
    ];

    const tick = (now: number) => {
      ctx.clearRect(0, 0, W, H);
      const rot = (((now - startTime) % SPIN_PERIOD_MS) / SPIN_PERIOD_MS) * Math.PI * 2;

      for (let idx = 0; idx < emitters.length; idx++) {
        const em = emitters[idx];
        const a = rot + em.offset;
        const ex = cx + Math.cos(a) * em.r * scale;
        const ey = cy + Math.sin(a) * em.r * scale;

        if (Math.random() > 0.35) {
          if (trailPoints.length >= 85) trailPoints.shift();
          trailPoints.push({
            x: ex,
            y: ey,
            color: em.color,
            life: 1,
            radius: (compact ? 3.2 : 4.2) + Math.random() * 3,
          });
        }

        if (Math.random() > 0.66) {
          const tangentAngle = a - Math.PI * 0.5 + (Math.random() - 0.5) * 0.6;
          const speed = 0.65 + Math.random() * 1.3;
          if (glitters.length >= 90) glitters.shift();
          glitters.push({
            x: ex + (Math.random() - 0.5) * 5,
            y: ey + (Math.random() - 0.5) * 5,
            vx: Math.cos(tangentAngle) * speed + Math.cos(a) * 0.3,
            vy: Math.sin(tangentAngle) * speed + Math.sin(a) * 0.3,
            size: (compact ? 3.2 : 4) + Math.random() * 4.8,
            color: idx % 2 === 0 ? em.color : PALETTE[(Math.random() * PALETTE.length) | 0],
            life: 1,
            decay: 0.02 + Math.random() * 0.014,
            rot: Math.random() * Math.PI,
            rotSpeed: (Math.random() - 0.5) * 0.16,
            isStar: Math.random() > 0.25,
          });
        }
      }

      for (let i = trailPoints.length - 1; i >= 0; i--) {
        const p = trailPoints[i];
        p.life -= 0.03;
        if (p.life <= 0) {
          trailPoints.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = p.life * 0.65;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * p.life, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = glitters.length - 1; i >= 0; i--) {
        const g = glitters[i];
        g.x += g.vx;
        g.y += g.vy;
        g.vx *= 0.985;
        g.vy *= 0.985;
        g.rot += g.rotSpeed;
        g.life -= g.decay;
        if (g.life <= 0) {
          glitters.splice(i, 1);
          continue;
        }
        if (g.isStar) {
          drawFourPointStar(g.x, g.y, g.size * (0.5 + 0.5 * g.life), g.rot, g.color, g.life);
        } else {
          ctx.globalAlpha = g.life;
          ctx.fillStyle = g.color;
          ctx.beginPath();
          ctx.arc(g.x, g.y, g.size * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(tick);
    };

    const burstTimer = window.setTimeout(() => {
      spawnGlitter(cx, cy, true);
    }, 350);

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(burstTimer);
      ro?.disconnect();
      window.removeEventListener('resize', measure);
      burstRef.current = null;
    };
  }, [compact]);

  const handleBurst = (e: React.PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (!stage || !burstRef.current) return;
    const rect = stage.getBoundingClientRect();
    burstRef.current(e.clientX - rect.left, e.clientY - rect.top);
  };

  return (
    <div
      ref={stageRef}
      onPointerDown={handleBurst}
      role="status"
      aria-live="polite"
      data-testid="snugpaint-loader"
      className={`snug-loader-stage relative flex w-full items-center justify-center overflow-hidden select-none ${
        compact ? 'min-h-[260px] h-full py-8' : 'min-h-[60dvh] py-14'
      }`}
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full z-[2]"
      />

      {/* Twinkling corner accent stars */}
      <svg
        className="snug-twinkle-star top-6 left-8 w-5 h-5"
        style={{ animationDelay: '0s' }}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#FACC15" />
      </svg>
      <svg
        className="snug-twinkle-star top-8 right-10 w-4 h-4"
        style={{ animationDelay: '0.7s' }}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#38BDF8" />
      </svg>
      <svg
        className="snug-twinkle-star bottom-8 left-12 w-4 h-4"
        style={{ animationDelay: '1.3s' }}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#22C55E" />
      </svg>
      <svg
        className="snug-twinkle-star bottom-6 right-10 w-5 h-5"
        style={{ animationDelay: '0.4s' }}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#F97316" />
      </svg>

      <div className="snug-loader-lockup relative z-[1] flex flex-col items-center justify-center gap-4">
        <div
          ref={swirlRef}
          className={`snug-swirl-wrap cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95 ${
            compact ? 'h-32 w-32 sm:h-40 sm:w-40' : 'h-40 w-40 sm:h-48 sm:w-48'
          }`}
        >
          <svg className="snug-swirl-svg h-full w-full overflow-visible" viewBox="0 0 148 148" aria-hidden="true">
            <path
              className="snug-paint-blob"
              d="M76 34 C96 34, 114 50, 108 68 C104 80, 92 82, 86 90 C80 98, 62 96, 56 80 C50 62, 58 34, 76 34 Z"
            />
            <path className="snug-arc snug-arc-blue" d="M 96 28 A 54 54 0 1 0 116 102" />
            <path className="snug-arc snug-arc-orange" d="M 74 34 A 44 44 0 1 0 116 92" />
            <path className="snug-arc snug-arc-yellow" d="M 74 47 A 33 33 0 1 0 107 88" />
            <path className="snug-arc snug-arc-green" d="M 74 59 A 22 22 0 1 0 98 84" />
          </svg>
        </div>

        <div
          className={`flex items-baseline justify-center gap-0.5 font-black tracking-wide ${
            compact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
          }`}
          aria-hidden="true"
        >
          {LOADING_CHARS.map((item, idx) => (
            <span key={idx} className={`snug-loading-char snug-lc-${item.cls}`}>
              {item.ch}
            </span>
          ))}
        </div>
        <span className="sr-only">{srLabel}</span>
      </div>
    </div>
  );
}
