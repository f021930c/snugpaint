import { useCallback, useRef, useState } from 'react';
import { Palette, Sparkles, X } from 'lucide-react';
import { playCuteClickSound } from '../engine/sounds';
import { FourPointStar, PopupHeaderStars, PopupRainbowBar } from './PopupChrome';

interface RainbowColourPickerProps {
  initialHex: string;
  onSelect: (hex: string) => void;
  onClose: () => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full || 'FF6B6B', 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (ch: number) =>
    Math.round((ch + m) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function RainbowColourPicker({ initialHex, onSelect, onClose }: RainbowColourPickerProps) {
  const init = hexToHsv(initialHex);
  const [hue, setHue] = useState(init.h);
  const [sat, setSat] = useState(init.s);
  const [val, setVal] = useState(init.v);

  const svBoxRef = useRef<HTMLDivElement | null>(null);
  const hueBarRef = useRef<HTMLDivElement | null>(null);
  const draggingSvRef = useRef(false);
  const draggingHueRef = useRef(false);

  const currentHex = hsvToHex(hue, sat, val);
  const pureHueHex = hsvToHex(hue, 1, 1);

  const updateSvFromClient = useCallback((clientX: number, clientY: number) => {
    const el = svBoxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = clamp((clientX - rect.left) / rect.width, 0, 1);
    const v = clamp(1 - (clientY - rect.top) / rect.height, 0, 1);
    setSat(s);
    setVal(v);
  }, []);

  const updateHueFromClient = useCallback((clientX: number) => {
    const el = hueBarRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const h = clamp((clientX - rect.left) / rect.width, 0, 1) * 360;
    setHue(h >= 360 ? 359.9 : h);
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Pick Any Rainbow Colour"
      data-testid="rainbow-colour-picker-modal"
      onClick={onClose}
    >
      <div
        className="animate-snug-pop w-full max-w-sm overflow-hidden rounded-[28px] border-4 border-white bg-white shadow-[0_18px_40px_rgba(30,41,59,0.2)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sunny sky-to-cobalt header */}
        <div
          className="relative flex items-center justify-between px-5 py-4 text-white"
          style={{ background: 'linear-gradient(155deg, #38BDF8 0%, #2563EB 100%)' }}
        >
          <PopupHeaderStars />
          <div className="relative z-10 flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-orange-500 shadow-[0_4px_0_rgba(15,23,42,0.12)]">
              <Palette className="h-5 w-5" />
            </span>
            <h2 className="text-xl font-bold [text-shadow:0_2px_0_rgba(15,23,42,0.14)]">Pick Any Colour!</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close colour picker"
            className="relative z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-xs hover:bg-white active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <PopupRainbowBar />

        <div className="p-5 space-y-4">
          {/* 2D Saturation / Brightness Square */}
          <div
            ref={svBoxRef}
            data-testid="rainbow-sv-box"
            style={{
              touchAction: 'none',
              backgroundColor: pureHueHex,
              backgroundImage:
                'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #FFFFFF, transparent)',
            }}
            onPointerDown={(e) => {
              draggingSvRef.current = true;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore synthetic pointer capture errors
              }
              updateSvFromClient(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!draggingSvRef.current) return;
              updateSvFromClient(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              draggingSvRef.current = false;
            }}
            onPointerCancel={() => {
              draggingSvRef.current = false;
            }}
            className="relative h-48 w-full cursor-crosshair rounded-2xl shadow-inner ring-2 ring-slate-200 select-none"
          >
            {/* Thumb */}
            <div
              className="pointer-events-none absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white shadow-lg ring-2 ring-slate-900/40"
              style={{
                left: `${sat * 100}%`,
                top: `${(1 - val) * 100}%`,
                backgroundColor: currentHex,
              }}
            />
          </div>

          {/* Full Rainbow Hue Bar */}
          <div
            ref={hueBarRef}
            data-testid="rainbow-hue-bar"
            style={{
              touchAction: 'none',
              background:
                'linear-gradient(to right, #FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)',
            }}
            onPointerDown={(e) => {
              draggingHueRef.current = true;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore synthetic pointer capture errors
              }
              updateHueFromClient(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!draggingHueRef.current) return;
              updateHueFromClient(e.clientX);
            }}
            onPointerUp={() => {
              draggingHueRef.current = false;
            }}
            onPointerCancel={() => {
              draggingHueRef.current = false;
            }}
            className="relative h-10 w-full cursor-pointer rounded-full shadow-inner ring-2 ring-slate-200 select-none"
          >
            <div
              className="pointer-events-none absolute top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white shadow-md ring-2 ring-slate-900/35"
              style={{
                left: `${(hue / 360) * 100}%`,
                backgroundColor: pureHueHex,
              }}
            />
          </div>

          {/* Live Selected Colour Preview + Hex */}
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3.5 py-2.5 ring-1 ring-slate-200">
            <div className="flex items-center gap-3">
              <div
                data-testid="rainbow-preview-swatch"
                className="h-12 w-12 rounded-2xl border-2 border-white shadow-md ring-1 ring-slate-300"
                style={{ backgroundColor: currentHex }}
              />
              <div>
                <p className="text-xs font-bold text-slate-500">Your Colour</p>
                <p className="text-base font-black text-slate-900 tracking-wide">{currentHex}</p>
              </div>
            </div>
            <Sparkles className="h-5 w-5 text-amber-500" />
          </div>

          {/* Action Button */}
          <button
            type="button"
            data-testid="rainbow-picker-confirm-btn"
            onClick={() => {
              playCuteClickSound();
              onSelect(currentHex);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#F97316] px-6 py-3.5 text-[18px] font-bold text-white shadow-[0_5px_0_#C2410C] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#FB923C] hover:shadow-[0_6px_0_#C2410C] active:translate-y-1 active:shadow-[0_1px_0_#C2410C]"
          >
            <FourPointStar size={20} />
            <span>Use This Colour!</span>
          </button>
        </div>
      </div>
    </div>
  );
}
