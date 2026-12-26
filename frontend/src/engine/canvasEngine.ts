import type { StickerId, ToolId } from '../types';
import { buildLineArtMask, computeRegionMask, scanlineFloodFill } from './floodFill';
import { hexToRgba } from './palette';
import { drawStickerOnCanvas } from './stickers';

const MAX_HISTORY = 25;

export interface EngineCallbacks {
  onHistoryChange?: (canUndo: boolean, canRedo: boolean) => void;
  onCommit?: () => void;
  onBucketFill?: () => void;
  onStickerStamp?: () => void;
}

/**
 * Pure TypeScript Canvas 2D colouring engine (framework-independent).
 * Operates in fixed internal artwork coordinates so zoom, resize, and screen
 * rotation never misalign strokes.
 */
export class ColouringEngine {
  readonly width: number;
  readonly height: number;

  private colorCanvas: HTMLCanvasElement;
  private colorCtx: CanvasRenderingContext2D;
  private lineArtCanvas: HTMLCanvasElement;
  private lineArtMask: Uint8Array;

  private history: ImageData[] = [];
  private historyIndex = -1;

  private activeStrokeBackup: ImageData | null = null;
  private lastX = 0;
  private lastY = 0;
  private rainbowHue = 0;
  private isDrawing = false;

  private tool: ToolId = 'bucket';
  private color = '#EF4444';
  private brushRadius = 18;
  private stickerId: StickerId = 'star';
  private stayInsideLines = false;
  private strokeHasRegionClip = false;
  private baseStrokeCanvas: HTMLCanvasElement | null = null;
  private strokeCanvas: HTMLCanvasElement | null = null;
  private regionMaskCanvas: HTMLCanvasElement | null = null;
  private callbacks: EngineCallbacks;

  constructor(
    colorCanvas: HTMLCanvasElement,
    lineArtCanvas: HTMLCanvasElement,
    lineArtImage: HTMLImageElement,
    callbacks: EngineCallbacks = {},
  ) {
    this.width = lineArtImage.naturalWidth || 960;
    this.height = lineArtImage.naturalHeight || 1120;
    this.colorCanvas = colorCanvas;
    this.lineArtCanvas = lineArtCanvas;
    this.callbacks = callbacks;

    this.colorCanvas.width = this.width;
    this.colorCanvas.height = this.height;
    this.lineArtCanvas.width = this.width;
    this.lineArtCanvas.height = this.height;

    const cCtx = this.colorCanvas.getContext('2d', { willReadFrequently: true });
    const lCtx = this.lineArtCanvas.getContext('2d', { willReadFrequently: true });
    if (!cCtx || !lCtx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.colorCtx = cCtx;

    // White paper base
    this.colorCtx.fillStyle = '#FFFFFF';
    this.colorCtx.fillRect(0, 0, this.width, this.height);

    // Draw line art overlay and extract flood-fill wall mask
    lCtx.clearRect(0, 0, this.width, this.height);
    lCtx.drawImage(lineArtImage, 0, 0, this.width, this.height);
    const lineData = lCtx.getImageData(0, 0, this.width, this.height).data;
    this.lineArtMask = buildLineArtMask(lineData);

    this.pushHistory();
  }

  setTool(tool: ToolId) {
    this.tool = tool;
  }

  setColor(hex: string) {
    this.color = hex;
  }

  setBrushRadius(radius: number) {
    this.brushRadius = radius;
  }

  setSticker(id: StickerId) {
    this.stickerId = id;
  }

  setStayInsideLines(enabled: boolean) {
    this.stayInsideLines = enabled;
  }

  private ensureClipCanvases() {
    if (!this.baseStrokeCanvas) {
      this.baseStrokeCanvas = document.createElement('canvas');
      this.baseStrokeCanvas.width = this.width;
      this.baseStrokeCanvas.height = this.height;
    }
    if (!this.strokeCanvas) {
      this.strokeCanvas = document.createElement('canvas');
      this.strokeCanvas.width = this.width;
      this.strokeCanvas.height = this.height;
    }
    if (!this.regionMaskCanvas) {
      this.regionMaskCanvas = document.createElement('canvas');
      this.regionMaskCanvas.width = this.width;
      this.regionMaskCanvas.height = this.height;
    }
  }

  async restoreFromBlob(blob: Blob): Promise<void> {
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = url;
      });
      this.colorCtx.clearRect(0, 0, this.width, this.height);
      this.colorCtx.fillStyle = '#FFFFFF';
      this.colorCtx.fillRect(0, 0, this.width, this.height);
      this.colorCtx.drawImage(img, 0, 0, this.width, this.height);
      this.history = [];
      this.historyIndex = -1;
      this.pushHistory();
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  beginPoint(x: number, y: number, pressure = 0.5): void {
    if (this.tool === 'sticker') {
      const stampRadius = Math.max(36, Math.min(82, this.brushRadius * 2.4 + 14));
      drawStickerOnCanvas(this.colorCtx, this.stickerId, x, y, stampRadius);
      this.pushHistory();
      this.callbacks.onStickerStamp?.();
      this.callbacks.onCommit?.();
      return;
    }

    if (this.tool === 'bucket') {
      const imgData = this.colorCtx.getImageData(0, 0, this.width, this.height);
      const changed = scanlineFloodFill(
        imgData.data,
        this.lineArtMask,
        this.width,
        this.height,
        x,
        y,
        hexToRgba(this.color),
      );
      if (changed) {
        this.colorCtx.putImageData(imgData, 0, 0);
        this.pushHistory();
        this.callbacks.onBucketFill?.();
        this.callbacks.onCommit?.();
      }
      return;
    }

    this.activeStrokeBackup = this.colorCtx.getImageData(0, 0, this.width, this.height);
    this.isDrawing = true;
    this.lastX = x;
    this.lastY = y;
    this.strokeHasRegionClip = false;

    // "Stay Inside the Lines" mode: clip freehand strokes to the enclosed region where the finger/stylus started!
    if (this.stayInsideLines && this.tool !== 'eraser') {
      const mask = computeRegionMask(this.lineArtMask, this.width, this.height, x, y);
      if (mask) {
        this.ensureClipCanvases();
        const baseCtx = this.baseStrokeCanvas!.getContext('2d');
        const strokeCtx = this.strokeCanvas!.getContext('2d');
        const maskCtx = this.regionMaskCanvas!.getContext('2d');
        if (baseCtx && strokeCtx && maskCtx) {
          baseCtx.clearRect(0, 0, this.width, this.height);
          baseCtx.drawImage(this.colorCanvas, 0, 0);
          strokeCtx.clearRect(0, 0, this.width, this.height);

          const imgData = maskCtx.createImageData(this.width, this.height);
          const d = imgData.data;
          for (let i = 0; i < mask.length; i++) {
            if (mask[i]) {
              const o = i << 2;
              d[o] = 255;
              d[o + 1] = 255;
              d[o + 2] = 255;
              d[o + 3] = 255;
            }
          }
          maskCtx.putImageData(imgData, 0, 0);
          this.strokeHasRegionClip = true;
        }
      } else {
        // Finger landed directly on a black outline while Stay Inside the Lines is ON — ignore stroke
        this.isDrawing = false;
        this.activeStrokeBackup = null;
        return;
      }
    }

    this.drawSegment(x, y, x + 0.01, y + 0.01, pressure);
  }

  movePoint(x: number, y: number, pressure = 0.5): void {
    if (!this.isDrawing) return;
    this.drawSegment(this.lastX, this.lastY, x, y, pressure);
    this.lastX = x;
    this.lastY = y;
  }

  endPoint(): void {
    if (!this.isDrawing) return;
    this.isDrawing = false;
    this.activeStrokeBackup = null;
    this.pushHistory();
    this.callbacks.onCommit?.();
  }

  /**
   * Cleanly cancels an active stroke (e.g. when a 2nd finger lands for pinch-zoom
   * or an active stylus arrives right after a resting palm touch).
   */
  cancelStroke(): void {
    if (!this.isDrawing) return;
    this.isDrawing = false;
    if (this.activeStrokeBackup) {
      this.colorCtx.putImageData(this.activeStrokeBackup, 0, 0);
      this.activeStrokeBackup = null;
    }
  }

  private drawSegment(x0: number, y0: number, x1: number, y1: number, pressure: number): void {
    const targetCtx =
      this.strokeHasRegionClip && this.strokeCanvas
        ? this.strokeCanvas.getContext('2d')!
        : this.colorCtx;
    this.paintSegmentOn(targetCtx, x0, y0, x1, y1, pressure);

    if (this.strokeHasRegionClip && this.strokeCanvas && this.regionMaskCanvas && this.baseStrokeCanvas) {
      const sCtx = this.strokeCanvas.getContext('2d')!;
      sCtx.save();
      sCtx.globalCompositeOperation = 'destination-in';
      sCtx.drawImage(this.regionMaskCanvas, 0, 0);
      sCtx.restore();

      this.colorCtx.clearRect(0, 0, this.width, this.height);
      this.colorCtx.drawImage(this.baseStrokeCanvas, 0, 0);
      this.colorCtx.drawImage(this.strokeCanvas, 0, 0);
    }
  }

  private paintSegmentOn(
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    pressure: number,
  ): void {
    const p = pressure > 0 ? Math.max(0.25, Math.min(1.4, pressure * 1.35)) : 1;
    const radius = this.tool === 'brush' ? this.brushRadius * p : this.brushRadius;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (this.tool === 'eraser') {
      // Paint back crisp white paper (line-art sits on a separate layer above!)
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = radius * 2.2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    } else if (this.tool === 'marker') {
      ctx.strokeStyle = this.color;
      ctx.lineWidth = radius * 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    } else if (this.tool === 'brush') {
      ctx.strokeStyle = this.color;
      ctx.globalAlpha = 0.72;
      ctx.shadowColor = this.color;
      ctx.shadowBlur = Math.max(4, radius * 0.45);
      ctx.lineWidth = radius * 1.9;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    } else if (this.tool === 'rainbow') {
      const dist = Math.hypot(x1 - x0, y1 - y0);
      this.rainbowHue = (this.rainbowHue + Math.max(1.5, dist * 0.45)) % 360;
      ctx.strokeStyle = `hsl(${this.rainbowHue}, 92%, 56%)`;
      ctx.lineWidth = radius * 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    } else if (this.tool === 'glitter') {
      // Soft shimmering base in selected colour + scattered tiny 4-point sparkles & glitter specks
      ctx.strokeStyle = this.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = radius * 1.95;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      const dist = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(1, Math.ceil(dist / Math.max(6, radius * 0.55)));
      const glitterColors = ['#FFFFFF', '#FEF08A', '#FDE047', '#FBCFE8', '#BAE6FD'];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const cx = x0 + (x1 - x0) * t;
        const cy = y0 + (y1 - y0) * t;
        const specks = Math.max(3, Math.floor(radius * 0.28));
        for (let s = 0; s < specks; s++) {
          const angle = Math.random() * Math.PI * 2;
          const r = Math.sqrt(Math.random()) * radius * 0.95;
          const gx = cx + Math.cos(angle) * r;
          const gy = cy + Math.sin(angle) * r;
          const gColor = glitterColors[Math.floor(Math.random() * glitterColors.length)];
          ctx.globalAlpha = 0.72 + Math.random() * 0.28;
          ctx.fillStyle = gColor;
          if (Math.random() > 0.55) {
            // Tiny crisp 4-point glitter star
            const sr = 2.6 + Math.random() * Math.max(2.5, radius * 0.18);
            const ir = sr * 0.32;
            ctx.beginPath();
            for (let k = 0; k < 8; k++) {
              const rad = k % 2 === 0 ? sr : ir;
              const a = (k * Math.PI) / 4;
              const px = gx + Math.cos(a) * rad;
              const py = gy + Math.sin(a) * rad;
              if (k === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(gx, gy, 1.3 + Math.random() * 2.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    } else if (this.tool === 'crayon') {
      // Textured waxy crayon grain along the segment
      const dist = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(1, Math.ceil(dist / Math.max(2, radius * 0.22)));
      ctx.fillStyle = this.color;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const cx = x0 + (x1 - x0) * t;
        const cy = y0 + (y1 - y0) * t;
        const grains = Math.max(10, Math.floor(radius * 1.3));
        for (let g = 0; g < grains; g++) {
          const angle = Math.random() * Math.PI * 2;
          const r = Math.sqrt(Math.random()) * radius;
          const gx = cx + Math.cos(angle) * r;
          const gy = cy + Math.sin(angle) * r;
          const dot = 1.6 + Math.random() * 2.4;
          ctx.globalAlpha = 0.35 + Math.random() * 0.55;
          ctx.fillRect(gx, gy, dot, dot);
        }
      }
    }

    ctx.restore();
  }

  /**
   * Returns true if the colour layer is completely blank white (e.g. after Clear or undoing all strokes).
   */
  isBlankWhite(): boolean {
    const data = this.colorCtx.getImageData(0, 0, this.width, this.height).data;
    // Stride by 16 bytes (every 4th pixel) for instant <1ms check
    for (let i = 0; i < data.length; i += 16) {
      if (data[i] < 252 || data[i + 1] < 252 || data[i + 2] < 252) {
        return false;
      }
    }
    return true;
  }

  /**
   * Clear is undoable — pushes to history so kids can recover accidental clears with 1 tap!
   */
  clear(): void {
    this.colorCtx.fillStyle = '#FFFFFF';
    this.colorCtx.fillRect(0, 0, this.width, this.height);
    this.pushHistory();
    this.callbacks.onCommit?.();
  }

  undo(): boolean {
    if (this.historyIndex <= 0) return false;
    this.historyIndex -= 1;
    this.colorCtx.putImageData(this.history[this.historyIndex], 0, 0);
    this.notifyHistory();
    this.callbacks.onCommit?.();
    return true;
  }

  redo(): boolean {
    if (this.historyIndex >= this.history.length - 1) return false;
    this.historyIndex += 1;
    this.colorCtx.putImageData(this.history[this.historyIndex], 0, 0);
    this.notifyHistory();
    this.callbacks.onCommit?.();
    return true;
  }

  exportColorLayerBlob(): Promise<Blob | null> {
    return new Promise((resolve) => {
      this.colorCanvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  }

  exportFlattenedPngBlob(): Promise<Blob | null> {
    const out = document.createElement('canvas');
    out.width = this.width;
    out.height = this.height;
    const ctx = out.getContext('2d');
    if (!ctx) return Promise.resolve(null);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.drawImage(this.colorCanvas, 0, 0);
    ctx.drawImage(this.lineArtCanvas, 0, 0);
    return new Promise((resolve) => out.toBlob((blob) => resolve(blob), 'image/png'));
  }

  /**
   * Compact flattened preview (white paper + child's colours + crisp black outlines)
   * shown directly in the category grid so kids immediately see which pages they've coloured!
   */
  exportPreviewThumbBlob(maxSide = 360): Promise<Blob | null> {
    const scale = Math.min(1, maxSide / Math.max(this.width, this.height));
    const tw = Math.max(1, Math.round(this.width * scale));
    const th = Math.max(1, Math.round(this.height * scale));
    const out = document.createElement('canvas');
    out.width = tw;
    out.height = th;
    const ctx = out.getContext('2d');
    if (!ctx) return Promise.resolve(null);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, tw, th);
    ctx.drawImage(this.colorCanvas, 0, 0, tw, th);
    ctx.drawImage(this.lineArtCanvas, 0, 0, tw, th);
    return new Promise((resolve) => out.toBlob((blob) => resolve(blob), 'image/png'));
  }

  private pushHistory(): void {
    const snap = this.colorCtx.getImageData(0, 0, this.width, this.height);
    if (this.historyIndex < this.history.length - 1) {
      this.history = this.history.slice(0, this.historyIndex + 1);
    }
    this.history.push(snap);
    if (this.history.length > MAX_HISTORY) {
      this.history.shift();
    }
    this.historyIndex = this.history.length - 1;
    this.notifyHistory();
  }

  private notifyHistory(): void {
    this.callbacks.onHistoryChange?.(
      this.historyIndex > 0,
      this.historyIndex < this.history.length - 1,
    );
  }
}
