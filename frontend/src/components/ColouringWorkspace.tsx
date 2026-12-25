import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Highlighter,
  PaintBucket,
  Paintbrush,
  Pencil,
  Redo2,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PageItem, ToolId } from '../types';
import { ColouringEngine } from '../engine/canvasEngine';
import { BRUSH_SIZES, KID_PALETTE } from '../engine/palette';
import { RainbowColourPicker } from './RainbowColourPicker';
import { useOfflineImage } from '../hooks/useOfflineImage';
import { loadDrawingProgress, saveDrawingProgress } from '../storage/db';

interface ColouringWorkspaceProps {
  page: PageItem;
  onBack: () => void;
  onProgressSaved: (pageId: string) => void;
}

const TOOLS: Array<{ id: ToolId; label: string; icon: typeof PaintBucket }> = [
  { id: 'bucket', label: 'Fill', icon: PaintBucket },
  { id: 'crayon', label: 'Crayon', icon: Pencil },
  { id: 'marker', label: 'Marker', icon: Highlighter },
  { id: 'brush', label: 'Brush', icon: Paintbrush },
  { id: 'rainbow', label: 'Rainbow', icon: Sparkles },
  { id: 'eraser', label: 'Eraser', icon: Eraser },
];

export function ColouringWorkspace({ page, onBack, onProgressSaved }: ColouringWorkspaceProps) {
  const lineArtSrc = useOfflineImage(page.lineArtUrl);
  const referenceSrc = useOfflineImage(page.referenceUrl);

  const colorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lineArtCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ColouringEngine | null>(null);

  const [tool, setTool] = useState<ToolId>('bucket');
  const [color, setColor] = useState<string>(KID_PALETTE[0].hex);
  const [sizeIdx, setSizeIdx] = useState<number>(1);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [showPeek, setShowPeek] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [showRainbowPicker, setShowRainbowPicker] = useState(false);
  const [ready, setReady] = useState(false);

  // Zoom & Pan state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  zoomRef.current = zoom;
  panRef.current = pan;

  // Active pointer tracking for palm rejection & 2-finger pinch-zoom
  const activePointersRef = useRef<Map<number, { x: number; y: number; type: string }>>(new Map());
  const drawingPointerIdRef = useRef<number | null>(null);
  const penActiveUntilRef = useRef<number>(0);
  const pinchStartRef = useRef<{ dist: number; zoom: number; midX: number; midY: number; panX: number; panY: number } | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const isDirtyRef = useRef(false);

  const persistProgress = useCallback(async () => {
    if (!isDirtyRef.current) return;
    const engine = engineRef.current;
    if (!engine) return;
    const [blob, previewBlob] = await Promise.all([
      engine.exportColorLayerBlob(),
      engine.exportPreviewThumbBlob(360),
    ]);
    if (blob) {
      await saveDrawingProgress(page.id, blob, previewBlob || undefined);
      onProgressSaved(page.id);
      isDirtyRef.current = false;
    }
  }, [page.id, onProgressSaved]);

  const scheduleSave = useCallback(() => {
    isDirtyRef.current = true;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void persistProgress();
    }, 350);
  }, [persistProgress]);

  // Initialize Canvas Engine once line-art image loads
  useEffect(() => {
    if (!lineArtSrc || !colorCanvasRef.current || !lineArtCanvasRef.current) return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      if (cancelled || !colorCanvasRef.current || !lineArtCanvasRef.current) return;
      const engine = new ColouringEngine(colorCanvasRef.current, lineArtCanvasRef.current, img, {
        onHistoryChange: (u, r) => {
          setCanUndo(u);
          setCanRedo(r);
        },
        onCommit: scheduleSave,
      });
      engine.setTool(tool);
      engine.setColor(color);
      engine.setBrushRadius(BRUSH_SIZES[sizeIdx].radius);
      engineRef.current = engine;

      const saved = await loadDrawingProgress(page.id);
      if (saved && !cancelled) {
        await engine.restoreFromBlob(saved);
      }
      if (!cancelled) setReady(true);
    };
    img.src = lineArtSrc;

    return () => {
      cancelled = true;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (isDirtyRef.current) void persistProgress();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lineArtSrc, page.id]);

  // Save on app hide / tab switch
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') void persistProgress();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [persistProgress]);

  // Keep engine synced with selected tool/color/size
  useEffect(() => {
    engineRef.current?.setTool(tool);
  }, [tool]);
  useEffect(() => {
    engineRef.current?.setColor(color);
  }, [color]);
  useEffect(() => {
    engineRef.current?.setBrushRadius(BRUSH_SIZES[sizeIdx].radius);
  }, [sizeIdx]);

  const clientToArtwork = (clientX: number, clientY: number) => {
    const canvas = colorCanvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * engine.width,
      y: ((clientY - rect.top) / rect.height) * engine.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    const engine = engineRef.current;
    if (!engine) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic or already-ended pointer
    }

    const now = performance.now();
    // Active stylus palm rejection: if pen arrives while a touch stroke is active, cancel the palm stroke!
    if (e.pointerType === 'pen') {
      penActiveUntilRef.current = now + 1200;
      if (drawingPointerIdRef.current !== null && drawingPointerIdRef.current !== e.pointerId) {
        engine.cancelStroke();
        drawingPointerIdRef.current = null;
      }
    } else if (e.pointerType === 'touch' && now < penActiveUntilRef.current) {
      // Ignore stray palm touches right after stylus use
      return;
    }

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });

    // Two-finger pinch-to-zoom & pan
    if (activePointersRef.current.size === 2) {
      engine.cancelStroke();
      drawingPointerIdRef.current = null;
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = {
        dist: Math.max(10, dist),
        zoom: zoomRef.current,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        panX: panRef.current.x,
        panY: panRef.current.y,
      };
      return;
    }

    if (activePointersRef.current.size > 2) return;

    const pt = clientToArtwork(e.clientX, e.clientY);
    if (!pt) return;
    drawingPointerIdRef.current = e.pointerId;
    engine.beginPoint(pt.x, pt.y, e.pressure || 0.5);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const engine = engineRef.current;
    if (!engine) return;

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    }

    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const nextZoom = Math.max(1, Math.min(4, pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist)));
      setZoom(nextZoom);
      if (nextZoom > 1.02) {
        setPan({
          x: pinchStartRef.current.panX + (midX - pinchStartRef.current.midX),
          y: pinchStartRef.current.panY + (midY - pinchStartRef.current.midY),
        });
      } else {
        setPan({ x: 0, y: 0 });
      }
      return;
    }

    if (drawingPointerIdRef.current !== e.pointerId) return;
    if (e.pointerType === 'pen') penActiveUntilRef.current = performance.now() + 1200;

    // Use coalesced events on 120Hz tablets/styluses for silky-smooth curves
    const nativeEvt = e.nativeEvent as PointerEvent;
    const coalesced = typeof nativeEvt.getCoalescedEvents === 'function' ? nativeEvt.getCoalescedEvents() : null;
    if (coalesced && coalesced.length > 0) {
      for (const ce of coalesced) {
        const pt = clientToArtwork(ce.clientX, ce.clientY);
        if (pt) engine.movePoint(pt.x, pt.y, ce.pressure || 0.5);
      }
    } else {
      const pt = clientToArtwork(e.clientX, e.clientY);
      if (pt) engine.movePoint(pt.x, pt.y, e.pressure || 0.5);
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLElement>, cancelled = false) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (drawingPointerIdRef.current === e.pointerId) {
      if (cancelled) {
        engineRef.current?.cancelStroke();
      } else {
        engineRef.current?.endPoint();
      }
      drawingPointerIdRef.current = null;
    }
  };

  const handleExportPng = async () => {
    const blob = await engineRef.current?.exportFlattenedPngBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${page.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const resetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col bg-[#FFF8F0] safe-top safe-bottom safe-left safe-right">
      {/* Top Action Bar */}
      <header className="shrink-0 flex items-center justify-between gap-2 px-2.5 sm:px-4 py-2 bg-white/95 border-b border-orange-200/80 shadow-xs z-20">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={async () => {
              await persistProgress();
              onBack();
            }}
            aria-label="Back to gallery"
            data-testid="workspace-back-btn"
            className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-orange-500 text-white shadow active:scale-95"
          >
            <ArrowLeft className="h-6 w-6" />
          </button>

          <button
            type="button"
            disabled={!canUndo}
            onClick={() => engineRef.current?.undo()}
            aria-label="Undo"
            data-testid="undo-btn"
            className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-sky-100 text-sky-700 disabled:opacity-35 active:scale-95"
          >
            <Undo2 className="h-6 w-6" />
          </button>

          <button
            type="button"
            disabled={!canRedo}
            onClick={() => engineRef.current?.redo()}
            aria-label="Redo"
            data-testid="redo-btn"
            className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-sky-100 text-sky-700 disabled:opacity-35 active:scale-95"
          >
            <Redo2 className="h-6 w-6" />
          </button>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.35).toFixed(2))))}
            disabled={zoom <= 1}
            aria-label="Zoom out"
            className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700 disabled:opacity-35 active:scale-95"
          >
            <ZoomOut className="h-5 w-5" />
          </button>
          {zoom > 1 && (
            <button
              type="button"
              onClick={resetZoom}
              aria-label="Reset zoom"
              className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-800 active:scale-95"
            >
              <RotateCcw className="h-5 w-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, Number((z + 0.35).toFixed(2))))}
            disabled={zoom >= 4}
            aria-label="Zoom in"
            className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700 disabled:opacity-35 active:scale-95"
          >
            <ZoomIn className="h-5 w-5" />
          </button>
        </div>

        {/* Peek, Clear, Save */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {referenceSrc && (
            <button
              type="button"
              onClick={() => setShowPeek((v) => !v)}
              aria-label="Toggle colour reference hint"
              data-testid="peek-btn"
              className={`flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-2xl shadow-xs active:scale-95 ${
                showPeek ? 'bg-purple-600 text-white' : 'bg-purple-100 text-purple-700'
              }`}
            >
              {showPeek ? <EyeOff className="h-6 w-6" /> : <Eye className="h-6 w-6" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            aria-label="Clear page"
            data-testid="clear-btn"
            className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 active:scale-95"
          >
            <Trash2 className="h-6 w-6" />
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            aria-label="Save picture as PNG"
            data-testid="export-btn"
            className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow active:scale-95"
          >
            <Download className="h-6 w-6" />
          </button>
        </div>
      </header>

      {/* Responsive Workspace Body: portrait = stacked bottom dock, landscape/desktop = left/right rails */}
      <div className="flex-1 min-h-0 flex flex-col landscape:flex-row lg:flex-row">
        {/* Tools + Brush Sizes Rail (Left in landscape, below canvas in portrait) */}
        <aside className="order-2 landscape:order-1 lg:order-1 shrink-0 bg-white/95 border-t landscape:border-t-0 landscape:border-r lg:border-t-0 lg:border-r border-orange-200/80 px-2 py-2 flex flex-row landscape:flex-col lg:flex-col items-center justify-between gap-2 overflow-x-auto landscape:overflow-y-auto no-scrollbar">
          <div className="flex flex-row landscape:flex-col lg:flex-col items-center gap-1.5 sm:gap-2">
            {TOOLS.map(({ id, label, icon: Icon }) => {
              const active = tool === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTool(id)}
                  aria-label={label}
                  data-testid={`tool-${id}`}
                  className={`flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 flex-col items-center justify-center rounded-2xl transition-transform active:scale-95 ${
                    active
                      ? 'bg-orange-500 text-white shadow-md scale-105 ring-2 ring-orange-300'
                      : 'bg-orange-50 text-slate-700 hover:bg-orange-100'
                  }`}
                >
                  <Icon className="h-6 w-6 sm:h-7 sm:w-7" />
                </button>
              );
            })}
          </div>

          {/* Brush Size Dots (hidden when Fill Bucket is selected to reduce clutter) */}
          {tool !== 'bucket' && (
            <div className="flex flex-row landscape:flex-col lg:flex-col items-center gap-1.5 pl-2 landscape:pl-0 landscape:pt-2 landscape:border-t lg:pt-2 lg:border-t border-orange-100">
              {BRUSH_SIZES.map((sz, idx) => (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => setSizeIdx(idx)}
                  aria-label={`${sz.label} size`}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 ${
                    sizeIdx === idx ? 'bg-amber-200 ring-2 ring-orange-500 scale-105' : 'bg-slate-100'
                  }`}
                >
                  <span
                    className="rounded-full bg-slate-800 block"
                    style={{ width: sz.dotPx, height: sz.dotPx }}
                  />
                </button>
              ))}
            </div>
          )}
        </aside>

        {/* Central Canvas Stage */}
        <main
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => handlePointerUpOrCancel(e, false)}
          onPointerCancel={(e) => handlePointerUpOrCancel(e, true)}
          style={{ touchAction: 'none' }}
          className="order-1 landscape:order-2 lg:order-2 relative flex-1 min-h-0 min-w-0 flex items-center justify-center overflow-hidden p-2 sm:p-4 bg-[#F5EDE2]"
        >
          {/* Floating Optional Reference Peek Card (inspired by your PDFs!) */}
          {showPeek && referenceSrc && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              data-testid="peek-card"
              className="absolute top-3 left-3 z-10 w-24 sm:w-32 md:w-40 overflow-hidden rounded-2xl bg-white p-1.5 shadow-xl ring-2 ring-purple-300"
            >
              <img
                src={referenceSrc}
                alt="Colour idea"
                className="w-full aspect-[6/7] rounded-xl object-contain bg-white"
              />
            </div>
          )}

          <div
            className="relative shadow-xl rounded-xl overflow-hidden bg-white"
            style={{
              aspectRatio: `${page.width || 960} / ${page.height || 1120}`,
              maxHeight: '100%',
              maxWidth: '100%',
              height: '100%',
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
          >
            <canvas
              ref={colorCanvasRef}
              data-testid="color-canvas"
              className="absolute inset-0 h-full w-full block"
            />
            <canvas
              ref={lineArtCanvasRef}
              className="absolute inset-0 h-full w-full block pointer-events-none"
            />
            {!ready && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/90 text-lg font-extrabold text-orange-500">
                Opening page…
              </div>
            )}
          </div>
        </main>

        {/* Colour Swatches Rail (Bottom in portrait, Right in landscape) */}
        <aside className="order-3 shrink-0 bg-white/95 border-t landscape:border-t-0 landscape:border-l lg:border-t-0 lg:border-l border-orange-200/80 px-2.5 py-2 flex flex-row landscape:flex-col lg:flex-col items-center gap-2 overflow-x-auto landscape:overflow-y-auto no-scrollbar">
          <div className="flex flex-row landscape:grid landscape:grid-cols-2 lg:grid lg:grid-cols-2 items-center gap-2">
            {/* Rainbow Custom Colour Picker Swatch */}
            {(() => {
              const isCustomActive =
                !KID_PALETTE.some((s) => s.hex.toUpperCase() === color.toUpperCase()) &&
                tool !== 'eraser' &&
                tool !== 'rainbow';
              return (
                <button
                  type="button"
                  onClick={() => setShowRainbowPicker(true)}
                  aria-label="Pick any rainbow colour"
                  title="Pick any colour"
                  data-testid="rainbow-colour-picker-btn"
                  className={`relative flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-full border-2 transition-transform active:scale-95 ${
                    isCustomActive ? 'scale-110 ring-4 ring-slate-800 border-white' : 'border-white shadow-sm ring-1 ring-slate-300'
                  }`}
                  style={{
                    background:
                      'conic-gradient(#EF4444, #F97316, #FACC15, #22C55E, #06B6D4, #3B82F6, #9333EA, #EC4899, #EF4444)',
                  }}
                >
                  <span
                    className="h-5 w-5 rounded-full border-2 border-white shadow-xs"
                    style={{ backgroundColor: isCustomActive ? color : '#FFFFFF' }}
                  />
                </button>
              );
            })()}
            {KID_PALETTE.map((swatch) => {
              const active = color === swatch.hex && tool !== 'eraser' && tool !== 'rainbow';
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => {
                    setColor(swatch.hex);
                    if (tool === 'eraser' || tool === 'rainbow') setTool('bucket');
                  }}
                  aria-label={swatch.name}
                  data-testid={`swatch-${swatch.hex}`}
                  className={`h-11 w-11 sm:h-12 sm:w-12 shrink-0 rounded-full border-2 transition-transform active:scale-95 ${
                    active ? 'scale-110 ring-4 ring-slate-800 border-white' : 'border-slate-300'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              );
            })}
          </div>
        </aside>
      </div>

      {showRainbowPicker && (
        <RainbowColourPicker
          initialHex={color}
          onSelect={(hex) => {
            setColor(hex);
            if (tool === 'eraser' || tool === 'rainbow') setTool('bucket');
            setShowRainbowPicker(false);
          }}
          onClose={() => setShowRainbowPicker(false)}
        />
      )}

      {/* Kid-Friendly Visual Clear Confirmation Modal (still 1-tap Undoable!) */}
      {confirmClear && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xs rounded-3xl bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-rose-100 text-rose-600">
              <Trash2 className="h-9 w-9" />
            </div>
            <h2 className="text-xl font-black text-slate-800 mb-5">Start fresh?</h2>
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                aria-label="Cancel clear"
                className="flex h-16 w-24 items-center justify-center rounded-2xl bg-slate-200 text-slate-700 active:scale-95"
              >
                <X className="h-8 w-8" />
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.clear();
                  setConfirmClear(false);
                }}
                aria-label="Confirm clear"
                data-testid="confirm-clear-btn"
                className="flex h-16 w-24 items-center justify-center rounded-2xl bg-rose-500 text-white shadow-lg active:scale-95"
              >
                <Check className="h-8 w-8" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
