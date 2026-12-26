import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  RotateCcw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PageItem, StickerId, ToolId } from '../types';
import { ColouringEngine } from '../engine/canvasEngine';
import { BRUSH_SIZES, KID_PALETTE } from '../engine/palette';
import { KID_STICKERS } from '../engine/stickers';
import {
  DrawingSoundController,
  isVoiceEnabled,
  playBucketSplashSound,
  playCuteClickSound,
  playDownloadSound,
  playMacTrashSound,
  playPrinterSound,
  playStickerStampSound,
  playToolSelectSound,
  playTrashLidPop,
  speakColourName,
  toggleVoiceEnabled,
} from '../engine/sounds';
import { CuteToolIcon, TOOL_VISUAL_META, spawnToolParticles } from './CuteToolIcons';
import { SnugPaintLoader } from './SnugPaintLoader';
import { CuteBackButton, CuteHistoryButton, PopupHeaderStars, PopupRainbowBar, SoundToggleButton } from './PopupChrome';
import { useOfflineImage } from '../hooks/useOfflineImage';
import { deleteDrawingProgress, loadDrawingProgress, saveDrawingProgress } from '../storage/db';

const RainbowColourPicker = lazy(() =>
  import('./RainbowColourPicker').then((m) => ({ default: m.RainbowColourPicker })),
);
const CelebrationBurst = lazy(() =>
  import('./CelebrationBurst').then((m) => ({ default: m.CelebrationBurst })),
);

interface ColouringWorkspaceProps {
  page: PageItem;
  onBack: () => void;
  onProgressSaved: (pageId: string) => void;
  onProgressDeleted: (pageId: string) => void;
}

function CutePrinterIcon({ rolling }: { rolling: boolean }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="h-6 w-6 sm:h-7 sm:w-7 overflow-visible"
    >
      <defs>
        <clipPath id="snug-paper-slot">
          <rect x="7" y="18" width="18" height="14" rx="2" />
        </clipPath>
      </defs>
      {/* Top paper feed */}
      <rect
        x="9"
        y="4"
        width="14"
        height="7"
        rx="2"
        className="fill-white/95 stroke-current"
        strokeWidth="2"
      />
      {/* Cute rounded printer body */}
      <rect
        x="4"
        y="10"
        width="24"
        height="12"
        rx="4"
        className="fill-current/15 stroke-current"
        strokeWidth="2.2"
      />
      {/* Little cheerful status light */}
      <circle cx="23" cy="14.5" r="1.5" className="fill-amber-300" />
      {/* Output slot line */}
      <line x1="8.5" y1="18.5" x2="23.5" y2="18.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      {/* Rolling paper coming out of the printer slot */}
      <g clipPath="url(#snug-paper-slot)">
        <g className={rolling ? 'snug-paper-rolling' : 'snug-paper-sheet'}>
          <rect
            x="9.5"
            y="16.5"
            width="13"
            height="10.5"
            rx="2"
            className="fill-white stroke-current"
            strokeWidth="2"
          />
          <line x1="12.5" y1="20.5" x2="19.5" y2="20.5" stroke="#EC4899" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="12.5" y1="23.5" x2="17.5" y2="23.5" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

function CuteTrashIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="h-6 w-6 sm:h-7 sm:w-7 overflow-visible"
    >
      {/* Hinged lid that flips open on hover & click */}
      <g className={`snug-trash-lid ${open ? 'snug-trash-lid-open' : ''}`}>
        <path
          d="M12.5 7.5V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <rect
          x="6"
          y="7.5"
          width="20"
          height="3.2"
          rx="1.6"
          className="fill-current/20 stroke-current"
          strokeWidth="2.1"
        />
      </g>
      {/* Cute rounded trash bin body */}
      <path
        d="M8.5 11.5h15l-1.3 13.5a3 3 0 0 1-3 2.7h-6.4a3 3 0 0 1-3-2.7L8.5 11.5Z"
        className="fill-white/85 stroke-current"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Friendly bin stripes */}
      <line x1="13" y1="15.5" x2="13.4" y2="23" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <line x1="19" y1="15.5" x2="18.6" y2="23" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

function CuteDownloadIcon({ dropping }: { dropping: boolean }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="h-6 w-6 sm:h-7 sm:w-7 overflow-visible"
    >
      {/* Cute rounded tray */}
      <path
        d="M6.5 20.5v3.2a3 3 0 0 0 3 3h13a3 3 0 0 0 3-3v-3.2"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Bouncy arrow that dips on hover and drops in on click */}
      <g className={dropping ? 'snug-dl-arrow-dropping' : 'snug-dl-arrow'}>
        <line x1="16" y1="6.5" x2="16" y2="19" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        <path
          d="M11 14.5 16 19.5l5-5"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

const TOOLS: Array<{ id: ToolId; label: string }> = [
  { id: 'bucket', label: 'Fill' },
  { id: 'crayon', label: 'Pencil' },
  { id: 'marker', label: 'Highlighter' },
  { id: 'brush', label: 'Paintbrush' },
  { id: 'rainbow', label: 'Rainbow' },
  { id: 'glitter', label: 'Glitter' },
  { id: 'sticker', label: 'Stickers' },
  { id: 'eraser', label: 'Eraser' },
];

export function ColouringWorkspace({ page, onBack, onProgressSaved, onProgressDeleted }: ColouringWorkspaceProps) {
  const lineArtSrc = useOfflineImage(page.lineArtUrl);
  const referenceSrc = useOfflineImage(page.referenceUrl);

  const colorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lineArtCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ColouringEngine | null>(null);

  const [tool, setTool] = useState<ToolId>('bucket');
  const [color, setColor] = useState<string>(KID_PALETTE[0].hex);
  const [sizeIdx, setSizeIdx] = useState<number>(1);
  const [stickerId, setStickerId] = useState<StickerId>('star');
  const [showStickerPicker, setShowStickerPicker] = useState(false);
  const [stayInsideLines, setStayInsideLines] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [voiceOn, setVoiceOn] = useState<boolean>(() => isVoiceEnabled());
  const [voicePressed, setVoicePressed] = useState(false);
  const [voiceToggled, setVoiceToggled] = useState(false);

  const spawnVoiceBurst = (btn: HTMLElement, muted: boolean) => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = btn.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const colors = ['#FACC15', '#2563EB', '#16A34A', '#F97316'];
    const count = muted ? 5 : 7;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const dist = 28 + Math.random() * 14;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('width', '13');
      svg.setAttribute('height', '13');
      svg.classList.add('snug-fx-particle');
      svg.style.left = `${cx - 6.5}px`;
      svg.style.top = `${cy - 6.5}px`;
      svg.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
      svg.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
      const isDot = muted || i % 2 === 1;
      const shape = document.createElementNS('http://www.w3.org/2000/svg', isDot ? 'circle' : 'path');
      if (muted) {
        shape.setAttribute('cx', '12');
        shape.setAttribute('cy', '12');
        shape.setAttribute('r', '5');
        shape.setAttribute('fill', '#CBD5E1');
      } else if (isDot) {
        shape.setAttribute('cx', '12');
        shape.setAttribute('cy', '12');
        shape.setAttribute('r', '5.5');
        shape.setAttribute('fill', colors[i % colors.length]);
      } else {
        shape.setAttribute('d', 'M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z');
        shape.setAttribute('fill', colors[i % colors.length]);
      }
      svg.appendChild(shape);
      document.body.appendChild(svg);
      window.setTimeout(() => svg.remove(), 580);
    }
  };
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [showPeek, setShowPeek] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [showRainbowPicker, setShowRainbowPicker] = useState(false);
  const [printingAnim, setPrintingAnim] = useState(false);
  const [trashAnim, setTrashAnim] = useState(false);
  const [downloadAnim, setDownloadAnim] = useState(false);
  const [animTool, setAnimTool] = useState<ToolId | null>(null);
  const [showSizePicker, setShowSizePicker] = useState(false);
  const sizePickerTimerRef = useRef<number | null>(null);
  const drawingSoundRef = useRef<DrawingSoundController | null>(null);
  const lastDrawClientRef = useRef<{ x: number; y: number } | null>(null);

  const closeSizePicker = useCallback(() => {
    if (sizePickerTimerRef.current) {
      window.clearTimeout(sizePickerTimerRef.current);
      sizePickerTimerRef.current = null;
    }
    setShowSizePicker(false);
  }, []);

  const openSizePicker = useCallback(() => {
    if (sizePickerTimerRef.current) {
      window.clearTimeout(sizePickerTimerRef.current);
    }
    setShowSizePicker(true);
    sizePickerTimerRef.current = window.setTimeout(() => {
      setShowSizePicker(false);
      sizePickerTimerRef.current = null;
    }, 5000);
  }, []);
  const [ready, setReady] = useState(false);

  // Zoom & Pan state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  zoomRef.current = zoom;
  panRef.current = pan;

  // Clamp pan so kids can comfortably bring any corner/edge into view with extra room,
  // while never losing the drawing off-screen.
  const clampPan = useCallback((nextX: number, nextY: number, nextZoom: number) => {
    if (nextZoom <= 1.02) return { x: 0, y: 0 };
    const stage = stageRef.current;
    const sw = stage?.clientWidth ?? 360;
    const sh = stage?.clientHeight ?? 480;
    const maxX = Math.max(80, (sw * (nextZoom - 1)) / 2 + 64);
    const maxY = Math.max(80, (sh * (nextZoom - 1)) / 2 + 64);
    return {
      x: Math.max(-maxX, Math.min(maxX, nextX)),
      y: Math.max(-maxY, Math.min(maxY, nextY)),
    };
  }, []);

  // Active pointer tracking for palm rejection & 2-finger pinch-zoom
  const activePointersRef = useRef<Map<number, { x: number; y: number; type: string }>>(new Map());
  const drawingPointerIdRef = useRef<number | null>(null);
  const pendingBucketRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    panStartX: number;
    panStartY: number;
    moved: boolean;
  } | null>(null);
  const penActiveUntilRef = useRef<number>(0);
  const pinchStartRef = useRef<{ dist: number; zoom: number; midX: number; midY: number; panX: number; panY: number } | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const isDirtyRef = useRef(false);

  const persistProgress = useCallback(async () => {
    if (!isDirtyRef.current) return;
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.isBlankWhite()) {
      await deleteDrawingProgress(page.id);
      onProgressDeleted(page.id);
      isDirtyRef.current = false;
      return;
    }
    const [blob, previewBlob] = await Promise.all([
      engine.exportColorLayerBlob(),
      engine.exportPreviewThumbBlob(360),
    ]);
    if (blob) {
      await saveDrawingProgress(page.id, blob, previewBlob || undefined);
      onProgressSaved(page.id);
      isDirtyRef.current = false;
    }
  }, [page.id, onProgressSaved, onProgressDeleted]);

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
        onBucketFill: () => {
          playBucketSplashSound();
        },
        onStickerStamp: () => {
          playStickerStampSound();
        },
        onCommit: scheduleSave,
      });
      engine.setTool(tool);
      engine.setColor(color);
      engine.setBrushRadius(BRUSH_SIZES[sizeIdx].radius);
      engine.setSticker(stickerId);
      engine.setStayInsideLines(stayInsideLines);
      engineRef.current = engine;
      if (!drawingSoundRef.current) {
        drawingSoundRef.current = new DrawingSoundController();
      }

      const saved = await loadDrawingProgress(page.id);
      if (saved && !cancelled) {
        await engine.restoreFromBlob(saved);
      }
      if (!cancelled) setReady(true);
    };
    img.src = lineArtSrc;

    return () => {
      cancelled = true;
      drawingSoundRef.current?.stop();
      if (sizePickerTimerRef.current) window.clearTimeout(sizePickerTimerRef.current);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (isDirtyRef.current) void persistProgress();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lineArtSrc, page.id]);

  // Save on app hide / tab switch
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        drawingSoundRef.current?.stop();
        void persistProgress();
      }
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
  useEffect(() => {
    engineRef.current?.setSticker(stickerId);
  }, [stickerId]);
  useEffect(() => {
    engineRef.current?.setStayInsideLines(stayInsideLines);
  }, [stayInsideLines]);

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
    if (showSizePicker) closeSizePicker();
    if (showStickerPicker) setShowStickerPicker(false);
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
      if (pendingBucketRef.current && pendingBucketRef.current.pointerId !== e.pointerId) {
        pendingBucketRef.current = null;
      }
    } else if (e.pointerType === 'touch' && now < penActiveUntilRef.current) {
      // Ignore stray palm touches right after stylus use
      return;
    }

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });

    // Two-finger pinch-to-zoom & pan
    if (activePointersRef.current.size === 2) {
      engine.cancelStroke();
      drawingSoundRef.current?.stop();
      drawingPointerIdRef.current = null;
      pendingBucketRef.current = null;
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

    // For Paint Bucket & Sticker Stamp: wait for a clean tap on pointerup so scrolling/panning or pinch never drops paint/stickers!
    if (tool === 'bucket' || tool === 'sticker') {
      pendingBucketRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        panStartX: panRef.current.x,
        panStartY: panRef.current.y,
        moved: false,
      };
      return;
    }

    drawingPointerIdRef.current = e.pointerId;
    lastDrawClientRef.current = { x: e.clientX, y: e.clientY };
    drawingSoundRef.current?.start(tool);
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
      const nextZoom = Math.max(1, Math.min(4.5, pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist)));
      setZoom(nextZoom);
      setPan(
        clampPan(
          pinchStartRef.current.panX + (midX - pinchStartRef.current.midX),
          pinchStartRef.current.panY + (midY - pinchStartRef.current.midY),
          nextZoom,
        ),
      );
      return;
    }

    // If Paint Bucket is active and user drags (>10px), treat as scroll/pan instead of dropping paint!
    const pendingBucket = pendingBucketRef.current;
    if (pendingBucket && pendingBucket.pointerId === e.pointerId) {
      const dx = e.clientX - pendingBucket.startX;
      const dy = e.clientY - pendingBucket.startY;
      if (!pendingBucket.moved && Math.hypot(dx, dy) > 10) {
        pendingBucket.moved = true;
      }
      if (pendingBucket.moved && zoomRef.current > 1.02) {
        setPan(clampPan(pendingBucket.panStartX + dx, pendingBucket.panStartY + dy, zoomRef.current));
      }
      return;
    }

    if (drawingPointerIdRef.current !== e.pointerId) return;
    if (e.pointerType === 'pen') penActiveUntilRef.current = performance.now() + 1200;

    if (lastDrawClientRef.current) {
      const speed = Math.hypot(
        e.clientX - lastDrawClientRef.current.x,
        e.clientY - lastDrawClientRef.current.y,
      );
      drawingSoundRef.current?.onMove(speed);
    }
    lastDrawClientRef.current = { x: e.clientX, y: e.clientY };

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

    const pendingBucket = pendingBucketRef.current;
    if (pendingBucket && pendingBucket.pointerId === e.pointerId) {
      pendingBucketRef.current = null;
      if (!cancelled && !pendingBucket.moved && activePointersRef.current.size === 0) {
        const pt = clientToArtwork(e.clientX, e.clientY);
        if (pt && engineRef.current) {
          engineRef.current.beginPoint(pt.x, pt.y, e.pressure || 0.5);
          engineRef.current.endPoint();
        }
      }
      return;
    }

    if (drawingPointerIdRef.current === e.pointerId) {
      drawingSoundRef.current?.stop();
      lastDrawClientRef.current = null;
      if (cancelled) {
        engineRef.current?.cancelStroke();
      } else {
        engineRef.current?.endPoint();
      }
      drawingPointerIdRef.current = null;
    }
  };

  const blobToDataUrl = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to encode image'));
      reader.readAsDataURL(blob);
    });

  const handleExportPng = async () => {
    setDownloadAnim(true);
    playDownloadSound();
    window.setTimeout(() => setDownloadAnim(false), 600);
    const blob = await engineRef.current?.exportFlattenedPngBlob();
    if (!blob) return;
    const filename = `${page.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;

    // Native Android app bridge (saves directly to Pictures/SnugPaint via MediaStore)
    const nativeBridge = (
      window as unknown as {
        SnugPaintNative?: { saveImage?: (dataUrl: string, filename: string) => void };
      }
    ).SnugPaintNative;
    if (nativeBridge?.saveImage) {
      const dataUrl = await blobToDataUrl(blob);
      nativeBridge.saveImage(dataUrl, filename);
      await persistProgress();
      setShowCelebration(true);
      return;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    await persistProgress();
    setShowCelebration(true);
  };

  const handlePrint = async () => {
    setPrintingAnim(true);
    playPrinterSound();
    window.setTimeout(() => setPrintingAnim(false), 650);
    const blob = await engineRef.current?.exportFlattenedPngBlob();
    if (!blob) return;

    // Native Android app bridge (opens Android system PrintManager dialog)
    const nativeBridge = (
      window as unknown as {
        SnugPaintNative?: { printImage?: (dataUrl: string, title: string) => void };
      }
    ).SnugPaintNative;
    if (nativeBridge?.printImage) {
      const dataUrl = await blobToDataUrl(blob);
      nativeBridge.printImage(dataUrl, page.title);
      return;
    }

    const url = URL.createObjectURL(blob);
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument;
    if (!doc) {
      URL.revokeObjectURL(url);
      iframe.remove();
      return;
    }
    doc.open();
    doc.write(`<!doctype html><html><head><title>${page.title} — SnugPaint</title><style>
      @page { size: auto; margin: 10mm; }
      html, body { margin: 0; padding: 0; height: 100%; display: flex; align-items: center; justify-content: center; background: #fff; }
      img { max-width: 100%; max-height: 100vh; object-fit: contain; display: block; }
    </style></head><body><img id="p" src="${url}" /></body></html>`);
    doc.close();
    const img = doc.getElementById('p') as HTMLImageElement | null;
    const triggerPrint = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        window.setTimeout(() => {
          URL.revokeObjectURL(url);
          iframe.remove();
        }, 1500);
      }
    };
    if (img) {
      if (img.complete) triggerPrint();
      else img.onload = triggerPrint;
    } else {
      triggerPrint();
    }
  };

  const resetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col bg-[#EAF6FF] safe-top safe-bottom safe-left safe-right">
      {/* Top Action Bar: Back stands separately on the left beside 2 centered rows on mobile; 1 sleek row on sm+ */}
      <header className="shrink-0 flex items-center gap-2.5 sm:gap-2 px-2.5 sm:px-4 py-2 bg-white border-b border-[#DCEBFA] shadow-xs z-20">
        <div className="shrink-0">
          <CuteBackButton
            size="sm"
            ariaLabel="Back to gallery"
            testId="workspace-back-btn"
            onClick={async () => {
              await persistProgress();
              onBack();
            }}
          />
        </div>

        <div className="flex-1 min-w-0 flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-y-2 sm:gap-2">
          {/* Mobile Row 1: Undo/Redo + Zoom (dissolves cleanly into left + center groups on sm+) */}
          <div className="flex items-center justify-center gap-2 sm:contents">
            <div className="flex items-center justify-center gap-2">
              <CuteHistoryButton
                kind="undo"
                disabled={!canUndo}
                onClick={() => {
                  playCuteClickSound();
                  if (engineRef.current?.undo()) {
                    scheduleSave();
                  }
                }}
              />

              <CuteHistoryButton
                kind="redo"
                disabled={!canRedo}
                onClick={() => {
                  playCuteClickSound();
                  if (engineRef.current?.redo()) {
                    scheduleSave();
                  }
                }}
              />
            </div>

            {/* Zoom Controls */}
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playCuteClickSound();
                  setZoom((z) => {
                    const nextZ = Math.max(1, Number((z - 0.4).toFixed(2)));
                    setPan((p) => clampPan(p.x, p.y, nextZ));
                    return nextZ;
                  });
                }}
                disabled={zoom <= 1}
                aria-label="Zoom out"
                className="flex h-11 w-11 md:h-12 md:w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 disabled:opacity-35 active:scale-95"
              >
                <ZoomOut className="h-5 w-5 md:h-6 md:w-6" />
              </button>
              {zoom > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    playCuteClickSound();
                    resetZoom();
                  }}
                  aria-label="Reset zoom"
                  className="flex h-11 w-11 md:h-12 md:w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 active:scale-95"
                >
                  <RotateCcw className="h-5 w-5 md:h-6 md:w-6" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  playCuteClickSound();
                  setZoom((z) => Math.min(4.5, Number((z + 0.4).toFixed(2))));
                }}
                disabled={zoom >= 4.5}
                aria-label="Zoom in"
                className="flex h-11 w-11 md:h-12 md:w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 disabled:opacity-35 active:scale-95"
              >
                <ZoomIn className="h-5 w-5 md:h-6 md:w-6" />
              </button>
            </div>
          </div>

          {/* Mobile Row 2 (Right group on sm+): Sound, Peek, Clear, Print, Save */}
          <div className="flex items-center justify-center gap-2">
            <SoundToggleButton compact />
            {referenceSrc && (
              <button
                type="button"
                onClick={() => {
                  playCuteClickSound();
                  setShowPeek((v) => !v);
                }}
                aria-label="Toggle colour reference hint"
                data-testid="peek-btn"
                className={`flex h-11 w-11 md:h-12 md:w-12 items-center justify-center rounded-2xl shadow-xs active:scale-95 ${
                  showPeek ? 'bg-purple-600 text-white' : 'bg-purple-100 text-purple-700'
                }`}
              >
                {showPeek ? <EyeOff className="h-5 w-5 md:h-6 md:w-6" /> : <Eye className="h-5 w-5 md:h-6 md:w-6" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setTrashAnim(true);
                playTrashLidPop();
                window.setTimeout(() => setTrashAnim(false), 550);
                setConfirmClear(true);
              }}
              aria-label="Clear page"
              title="Clear page"
              data-testid="clear-btn"
              className={`group flex h-11 w-11 md:h-12 md:w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-gradient-to-br hover:from-rose-500 hover:via-pink-500 hover:to-orange-400 hover:text-white hover:shadow-md active:translate-y-0 active:scale-90 ${
                trashAnim ? 'animate-snug-trash bg-gradient-to-br from-rose-500 via-pink-500 to-orange-400 text-white shadow-md' : ''
              }`}
            >
              <CuteTrashIcon open={trashAnim} />
            </button>

            <button
              type="button"
              onClick={() => void handlePrint()}
              aria-label="Print colouring page"
              title="Print page"
              data-testid="print-btn"
              className={`group flex h-11 w-11 md:h-12 md:w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-gradient-to-br hover:from-indigo-500 hover:via-violet-500 hover:to-sky-500 hover:text-white hover:shadow-md active:translate-y-0 active:scale-90 ${
                printingAnim ? 'animate-snug-print bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-500 text-white shadow-md' : ''
              }`}
            >
              <CutePrinterIcon rolling={printingAnim} />
            </button>

            <button
              type="button"
              onClick={() => void handleExportPng()}
              aria-label="Save picture as PNG"
              title="Save picture"
              data-testid="export-btn"
              className={`group flex h-11 w-11 md:h-12 md:w-12 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-gradient-to-br hover:from-emerald-400 hover:via-teal-500 hover:to-sky-500 hover:shadow-md active:translate-y-0 active:scale-90 ${
                downloadAnim ? 'animate-snug-download bg-gradient-to-br from-emerald-400 via-teal-500 to-sky-500 shadow-md' : ''
              }`}
            >
              <CuteDownloadIcon dropping={downloadAnim} />
            </button>
          </div>
        </div>
      </header>

      {/* Responsive Workspace Body: portrait = stacked bottom dock, landscape/desktop = left/right rails */}
      <div className="flex-1 min-h-0 flex flex-col landscape:flex-row lg:flex-row">
        {/* Tools Rail (1x9 row in portrait, 2x5 grid in mobile-landscape, 1x9 column on desktop — zero scrollbars!) */}
        <aside className="order-2 landscape:order-1 lg:order-1 shrink-0 bg-white border-t landscape:border-t-0 landscape:border-r lg:border-t-0 lg:border-r border-[#DCEBFA] px-1 sm:px-2 py-1.5 sm:py-2 flex flex-row landscape:flex-col lg:flex-col items-center justify-center z-10">
          <div className="flex flex-row landscape:grid landscape:grid-cols-2 lg:flex lg:flex-col items-center justify-center gap-1 sm:gap-1.5 lg:gap-2">
            {TOOLS.map(({ id, label }) => {
              const active = tool === id;
              const meta = TOOL_VISUAL_META[id];
              return (
                <div key={id} className={`snug-tool-wrap ${meta.cls}`}>
                  <button
                    type="button"
                    onClick={(e) => {
                      setTool(id);
                      setAnimTool(null);
                      window.requestAnimationFrame(() => setAnimTool(id));
                      playToolSelectSound(id);
                      spawnToolParticles(e.currentTarget, id, color);
                      if (id === 'sticker') {
                        closeSizePicker();
                        setShowStickerPicker((cur) => (tool === 'sticker' ? !cur : true));
                      } else if (id === 'bucket') {
                        closeSizePicker();
                        setShowStickerPicker(false);
                      } else {
                        setShowStickerPicker(false);
                        openSizePicker();
                      }
                      window.setTimeout(() => setAnimTool((cur) => (cur === id ? null : cur)), 520);
                    }}
                    aria-label={label}
                    data-testid={`tool-${id}`}
                    className={`snug-tool-btn ${meta.cls} h-9 w-9 sm:h-11 sm:w-11 lg:h-12 lg:w-12 shrink-0 rounded-[12px] sm:rounded-[15px] ${
                      active ? 'is-active' : ''
                    } ${animTool === id ? 'anim-click' : ''}`}
                  >
                    <CuteToolIcon toolId={id} selectedColor={color} />
                  </button>
                  <span className="snug-tool-tip hidden landscape:block lg:block" aria-hidden="true">
                    {meta.tip}
                  </span>
                </div>
              );
            })}

            {/* Stay Inside the Lines Toggle (9th slot right alongside the drawing tools!) */}
            <div className="snug-tool-wrap snug-tool-lines">
              <button
                type="button"
                onClick={(e) => {
                  const next = !stayInsideLines;
                  setStayInsideLines(next);
                  playCuteClickSound();
                  spawnToolParticles(e.currentTarget, 'rainbow', color);
                  if (next) {
                    speakColourName('Stay inside the lines');
                  }
                }}
                aria-label={stayInsideLines ? 'Stay inside the lines: On' : 'Stay inside the lines: Off'}
                aria-pressed={stayInsideLines}
                data-testid="stay-inside-lines-btn"
                className={`snug-tool-btn snug-tool-lines h-9 w-9 sm:h-11 sm:w-11 lg:h-12 lg:w-12 shrink-0 rounded-[12px] sm:rounded-[15px] ${
                  stayInsideLines ? 'is-active' : ''
                }`}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="4" strokeDasharray={stayInsideLines ? 'none' : '3 2.5'} />
                  <path d="M8 14.5 Q10.5 9.5 13 13 T16.5 10.5" strokeWidth="2.4" />
                  {stayInsideLines && (
                    <circle cx="18.5" cy="5.5" r="3.5" fill="#FACC15" stroke="#FFFFFF" strokeWidth="1.4" />
                  )}
                </svg>
              </button>
              <span className="snug-tool-tip hidden landscape:block lg:block" aria-hidden="true">
                {stayInsideLines ? 'Stay in Lines: On' : 'Stay in Lines: Off'}
              </span>
            </div>
          </div>
        </aside>

        {/* Central Canvas Stage */}
        <main
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => handlePointerUpOrCancel(e, false)}
          onPointerCancel={(e) => handlePointerUpOrCancel(e, true)}
          style={{
            touchAction: 'none',
            backgroundImage: 'radial-gradient(circle at 60% 35%, rgba(255, 255, 255, 0.65) 0%, transparent 68%)',
          }}
          className="order-1 landscape:order-2 lg:order-2 relative flex-1 min-h-0 min-w-0 flex items-center justify-center overflow-hidden p-2 sm:p-4 bg-[#EAF6FF]"
        >
          {/* Floating Brush Thickness Dots above the tools (hides on select or after 5s) */}
          {showSizePicker && tool !== 'bucket' && tool !== 'sticker' && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              data-testid="brush-size-popover"
              className="animate-snug-pop absolute bottom-3 left-1/2 -translate-x-1/2 landscape:bottom-auto landscape:top-1/2 landscape:left-3 landscape:translate-x-0 landscape:-translate-y-1/2 lg:bottom-auto lg:top-1/2 lg:left-3 lg:translate-x-0 lg:-translate-y-1/2 z-20 flex flex-row landscape:flex-col lg:flex-col items-center gap-2 rounded-full bg-white/95 px-3 py-2 landscape:px-2 landscape:py-3 lg:px-2 lg:py-3 shadow-xl ring-2 ring-orange-200 backdrop-blur-xs"
            >
              {BRUSH_SIZES.map((sz, idx) => (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => {
                    playCuteClickSound();
                    setSizeIdx(idx);
                    closeSizePicker();
                  }}
                  aria-label={`${sz.label} size`}
                  data-testid={`brush-size-${sz.id}`}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105 active:scale-90 ${
                    sizeIdx === idx ? 'bg-amber-200 ring-2 ring-orange-500 scale-105' : 'bg-slate-100 hover:bg-orange-50'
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
          {/* Floating Fun Kid Stickers & Stamps Picker */}
          {showStickerPicker && tool === 'sticker' && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              data-testid="sticker-picker-popover"
              className="animate-snug-pop absolute bottom-3 left-1/2 -translate-x-1/2 landscape:bottom-auto landscape:top-1/2 landscape:left-3 landscape:translate-x-0 landscape:-translate-y-1/2 lg:bottom-auto lg:top-1/2 lg:left-3 lg:translate-x-0 lg:-translate-y-1/2 z-20 grid grid-cols-4 landscape:grid-cols-2 lg:grid-cols-2 gap-1.5 rounded-[24px] bg-white/95 p-2.5 shadow-xl ring-2 ring-purple-200 backdrop-blur-xs"
            >
              {KID_STICKERS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    playCuteClickSound();
                    setStickerId(st.id);
                    setShowStickerPicker(false);
                  }}
                  aria-label={`${st.label} sticker`}
                  title={st.label}
                  data-testid={`sticker-opt-${st.id}`}
                  style={{ backgroundColor: st.bg }}
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl text-2xl transition-transform hover:scale-110 active:scale-90 ${
                    stickerId === st.id ? 'ring-3 ring-purple-500 scale-105 shadow-md' : 'ring-1 ring-black/5'
                  }`}
                >
                  {st.emoji}
                </button>
              ))}
            </div>
          )}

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
            className="relative rounded-[18px] sm:rounded-[24px] border-2 border-white/90 shadow-[0_12px_28px_rgba(37,99,235,0.08)] overflow-hidden bg-white"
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
              onContextMenu={(e) => e.preventDefault()}
              className="absolute inset-0 h-full w-full block select-none"
            />
            <canvas
              ref={lineArtCanvasRef}
              className="absolute inset-0 h-full w-full block pointer-events-none"
            />
            {!ready && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/95">
                <SnugPaintLoader srLabel="Opening page…" compact />
              </div>
            )}
          </div>
        </main>

        {/* Colour Swatches Rail (2 rows of 8 on mobile portrait = zero scroll; 2 columns on landscape/desktop) */}
        <aside className="order-3 shrink-0 bg-white border-t landscape:border-t-0 landscape:border-l lg:border-t-0 lg:border-l border-[#DCEBFA] px-2 py-2 flex items-center justify-center landscape:overflow-y-auto lg:overflow-y-auto no-scrollbar">
          <div className="grid grid-cols-8 landscape:grid-cols-2 lg:grid-cols-2 place-items-center gap-1.5 sm:gap-2 w-full max-w-md landscape:w-auto lg:w-auto">
            {/* Rainbow Custom Colour Picker Swatch */}
            {(() => {
              const isCustomActive =
                !KID_PALETTE.some((s) => s.hex.toUpperCase() === color.toUpperCase()) &&
                tool !== 'eraser' &&
                tool !== 'rainbow';
              return (
                <button
                  type="button"
                  onClick={() => {
                    playCuteClickSound();
                    setShowRainbowPicker(true);
                  }}
                  aria-label="Pick any rainbow colour"
                  title="Pick any colour"
                  data-testid="rainbow-colour-picker-btn"
                  className={`relative flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-full border-2 transition-transform active:scale-95 ${
                    isCustomActive ? 'scale-110 ring-3 ring-slate-800 border-white' : 'border-white shadow-sm ring-1 ring-slate-300'
                  }`}
                  style={{
                    background:
                      'conic-gradient(#EF4444, #F97316, #FACC15, #22C55E, #06B6D4, #3B82F6, #9333EA, #EC4899, #EF4444)',
                  }}
                >
                  <span
                    className="h-4 w-4 sm:h-5 sm:w-5 rounded-full border-2 border-white shadow-xs"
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
                    playCuteClickSound();
                    speakColourName(swatch.name);
                    setColor(swatch.hex);
                    if (tool === 'eraser' || tool === 'rainbow') setTool('bucket');
                  }}
                  aria-label={swatch.name}
                  data-testid={`swatch-${swatch.hex}`}
                  className={`h-9 w-9 sm:h-11 sm:w-11 shrink-0 rounded-full border-2 transition-transform active:scale-95 ${
                    active ? 'scale-110 ring-3 ring-slate-800 border-white' : 'border-slate-300'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              );
            })}

            {/* Animated 4-Colour Ring Colour Voice Toggle Circle (16th slot, exact same size as colour swatches) */}
            <div className="snug-cvoice-wrap">
              <button
                type="button"
                onClick={(e) => {
                  const next = toggleVoiceEnabled();
                  setVoiceOn(next);
                  setVoicePressed(true);
                  setVoiceToggled(false);
                  window.requestAnimationFrame(() => setVoiceToggled(true));
                  spawnVoiceBurst(e.currentTarget, !next);
                  playCuteClickSound();
                  if (next) {
                    speakColourName('Colour voice on');
                  }
                  window.setTimeout(() => setVoicePressed(false), 140);
                  window.setTimeout(() => setVoiceToggled(false), 480);
                }}
                aria-label={voiceOn ? 'Mute colour voice' : 'Unmute colour voice'}
                aria-pressed={!voiceOn}
                title={voiceOn ? 'Colour Voice: On' : 'Colour Voice: Off'}
                data-testid="palette-voice-btn"
                className={`snug-cvoice-btn h-9 w-9 sm:h-11 sm:w-11 shrink-0 ${
                  !voiceOn ? 'is-muted' : ''
                } ${voicePressed ? 'is-pressed' : ''} ${voiceToggled ? 'is-toggled' : ''}`}
              >
                <svg
                  className="cvoice-icon h-5 w-5 sm:h-6 sm:w-6 overflow-visible"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polygon className="cvoice-speaker" points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
                  <path className="cvoice-wave-1" d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path className="cvoice-wave-2" d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  <line className="cvoice-mute-slash" x1="3" y1="3" x2="21" y2="21" strokeWidth="3" />
                </svg>

                <svg className="snug-hover-star s1" width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#FACC15" />
                </svg>
                <svg className="snug-hover-star s2" width="10" height="10" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#F97316" />
                </svg>
              </button>
              <span className="snug-cvoice-ring" aria-hidden="true" />
            </div>
          </div>
        </aside>
      </div>

      <Suspense fallback={null}>
        {showCelebration && (
          <CelebrationBurst title={page.title} onClose={() => setShowCelebration(false)} />
        )}

        {showRainbowPicker && (
          <RainbowColourPicker
            initialHex={color}
            onSelect={(hex) => {
              speakColourName('Custom colour selected');
              setColor(hex);
              if (tool === 'eraser' || tool === 'rainbow') setTool('bucket');
              setShowRainbowPicker(false);
            }}
            onClose={() => setShowRainbowPicker(false)}
          />
        )}
      </Suspense>

      {/* Kid-Friendly Visual Clear Confirmation Modal (still 1-tap Undoable!) */}
      {confirmClear && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
          onClick={() => setConfirmClear(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-snug-pop w-full max-w-[320px] overflow-hidden rounded-[28px] border-4 border-white bg-white text-center shadow-[0_18px_40px_rgba(30,41,59,0.2)]"
          >
            <div
              className="relative flex flex-col items-center gap-3 px-6 pt-6 pb-5 text-white"
              style={{ background: 'linear-gradient(155deg, #FB7185 0%, #E11D48 100%)' }}
            >
              <PopupHeaderStars />
              <div className="animate-snug-float flex h-16 w-16 items-center justify-center rounded-[20px] bg-white text-rose-500 shadow-[0_6px_0_rgba(15,23,42,0.12)]">
                <Trash2 className="h-9 w-9" />
              </div>
              <h2 className="text-[23px] font-bold leading-tight [text-shadow:0_2px_0_rgba(15,23,42,0.14)]">
                Start Fresh?
              </h2>
            </div>

            <PopupRainbowBar />

            <div className="flex flex-col items-center gap-5 bg-white px-6 py-5">
              <p className="text-[16px] font-medium text-slate-600">
                Wipe this page clean to colour it again?
              </p>
              <div className="flex w-full items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    playCuteClickSound();
                    setConfirmClear(false);
                  }}
                  aria-label="Cancel clear"
                  className="flex h-13 flex-1 items-center justify-center rounded-full bg-slate-100 text-slate-700 shadow-[0_4px_0_#CBD5E1] transition active:translate-y-1 active:shadow-[0_1px_0_#CBD5E1]"
                >
                  <X className="h-7 w-7" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playMacTrashSound();
                    engineRef.current?.clear();
                    setConfirmClear(false);
                  }}
                  aria-label="Confirm clear"
                  data-testid="confirm-clear-btn"
                  className="flex h-13 flex-1 items-center justify-center rounded-full bg-[#F97316] text-white shadow-[0_4px_0_#C2410C] transition hover:bg-[#FB923C] active:translate-y-1 active:shadow-[0_1px_0_#C2410C]"
                >
                  <Check className="h-7 w-7" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
