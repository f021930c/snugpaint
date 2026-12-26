import type { ToolId } from '../types';

export interface ToolVisualMeta {
  cls: string;
  tip: string;
  fx: 'bucket-pour' | 'pencil-crumbs' | 'marker-ink' | 'brush-splash' | 'star' | 'eraser-crumbs';
}

export const TOOL_VISUAL_META: Record<ToolId, ToolVisualMeta> = {
  bucket: { cls: 'snug-tool-bucket', tip: 'Fill', fx: 'bucket-pour' },
  crayon: { cls: 'snug-tool-pencil', tip: 'Pencil', fx: 'pencil-crumbs' },
  marker: { cls: 'snug-tool-marker', tip: 'Marker', fx: 'marker-ink' },
  brush: { cls: 'snug-tool-brush', tip: 'Brush', fx: 'brush-splash' },
  rainbow: { cls: 'snug-tool-sparkle', tip: 'Sparkles', fx: 'star' },
  glitter: { cls: 'snug-tool-glitter', tip: 'Glitter', fx: 'star' },
  sticker: { cls: 'snug-tool-sticker', tip: 'Stickers', fx: 'star' },
  eraser: { cls: 'snug-tool-eraser', tip: 'Eraser', fx: 'eraser-crumbs' },
};

const SPARKLE_COLORS = ['#FACC15', '#2563EB', '#16A34A', '#38BDF8', '#F97316'];

function resolveAnimColor(selectedColor?: string, fallback = '#F97316'): string {
  const c = (selectedColor || '').trim();
  if (!c) return fallback;
  return c;
}

export function spawnToolParticles(btn: HTMLElement, toolId: ToolId, selectedColor?: string) {
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  const fxType = TOOL_VISUAL_META[toolId].fx;
  const rect = btn.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const fallbackColor = getComputedStyle(btn).getPropertyValue('--tool-color').trim() || '#F97316';
  const paintColor = resolveAnimColor(selectedColor, fallbackColor);
  const isLightPaint =
    paintColor.toUpperCase() === '#FFFFFF' ||
    paintColor.toUpperCase() === '#FFF' ||
    paintColor.toUpperCase() === '#FACC15';
  const count = fxType === 'star' ? 8 : fxType === 'bucket-pour' ? 7 : 6;

  for (let i = 0; i < count; i++) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    el.setAttribute('viewBox', '0 0 24 24');
    const size = fxType === 'bucket-pour' ? '14' : '12';
    el.setAttribute('width', size);
    el.setAttribute('height', size);
    el.classList.add('snug-fx-particle');

    let startX = cx - 6;
    let startY = cy - 6;
    let tx = 0;
    let ty = 0;
    let shapeTag: 'circle' | 'path' | 'rect' = 'circle';

    if (fxType === 'bucket-pour') {
      startX = rect.right - 14 + (Math.random() - 0.5) * 6;
      startY = rect.top + rect.height * 0.56;
      tx = 4 + (Math.random() - 0.35) * 20;
      ty = 34 + Math.random() * 26;
      el.classList.add('is-falling');
      el.style.animationDelay = `${i * 35}ms`;
      shapeTag = 'path';
    } else if (fxType === 'eraser-crumbs') {
      startX = cx + (Math.random() - 0.5) * 18;
      startY = rect.bottom - 14;
      tx = (Math.random() - 0.5) * 28;
      ty = 26 + Math.random() * 20;
      el.classList.add('is-falling');
      el.style.animationDelay = `${i * 25}ms`;
      shapeTag = 'rect';
    } else if (fxType === 'marker-ink') {
      startX = rect.left + 14;
      startY = rect.bottom - 16;
      tx = 18 + Math.random() * 26;
      ty = (Math.random() - 0.5) * 14;
    } else if (fxType === 'pencil-crumbs') {
      startX = rect.left + 12;
      startY = rect.bottom - 14;
      const angle = -Math.PI * 0.75 + Math.random() * Math.PI * 1.1;
      const dist = 18 + Math.random() * 16;
      tx = Math.cos(angle) * dist;
      ty = Math.sin(angle) * dist;
    } else if (fxType === 'brush-splash') {
      startX = rect.left + 14;
      startY = rect.bottom - 14;
      const angle = -Math.PI * 0.1 + (Math.random() - 0.5) * 1.3;
      const dist = 24 + Math.random() * 20;
      tx = Math.cos(angle) * dist;
      ty = Math.sin(angle) * dist;
      shapeTag = 'path';
    } else {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const dist = 28 + Math.random() * 18;
      tx = Math.cos(angle) * dist;
      ty = Math.sin(angle) * dist;
      shapeTag = 'path';
    }

    el.style.left = `${startX}px`;
    el.style.top = `${startY}px`;
    el.style.setProperty('--tx', `${tx}px`);
    el.style.setProperty('--ty', `${ty}px`);

    const color = fxType === 'star' ? SPARKLE_COLORS[i % SPARKLE_COLORS.length] : paintColor;
    const shape = document.createElementNS('http://www.w3.org/2000/svg', shapeTag);
    if (fxType === 'star') {
      shape.setAttribute('d', 'M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z');
    } else if (fxType === 'bucket-pour' || fxType === 'brush-splash') {
      shape.setAttribute('d', 'M12 3 C15.5 9 18 12.5 18 15.5 A6 6 0 1 1 6 15.5 C6 12.5 8.5 9 12 3 Z');
    } else if (fxType === 'eraser-crumbs') {
      shape.setAttribute('x', '7');
      shape.setAttribute('y', '9');
      shape.setAttribute('width', '10');
      shape.setAttribute('height', '6');
      shape.setAttribute('rx', '3');
    } else {
      shape.setAttribute('cx', '12');
      shape.setAttribute('cy', '12');
      shape.setAttribute('r', fxType === 'pencil-crumbs' ? '4.5' : '6');
    }
    shape.setAttribute('fill', color);
    if (fxType !== 'star') {
      shape.setAttribute('stroke', isLightPaint ? '#94A3B8' : 'rgba(255,255,255,0.85)');
      shape.setAttribute('stroke-width', '1.4');
    }
    el.appendChild(shape);

    document.body.appendChild(el);
    window.setTimeout(() => el.remove(), 760);
  }
}

export function CuteToolIcon({ toolId, selectedColor }: { toolId: ToolId; selectedColor: string }) {
  const animPaint = resolveAnimColor(selectedColor, 'currentColor');

  if (toolId === 'bucket') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11Z" />
        <path d="m5 2 5 5" />
        <path d="M2 13h15" />
        <path
          className="bucket-drop"
          d="M22 20a2 2 0 1 1-4 0c0-1.6 1.7-2.4 2-4 .3 1.6 2 2.4 2 4Z"
          fill={animPaint}
          stroke="currentColor"
          strokeWidth="1.2"
        />
      </svg>
    );
  }
  if (toolId === 'crayon') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path className="pencil-trail" d="M3 22 Q 8 19.5 14 22" stroke={animPaint} strokeWidth="2.4" />
        <g className="pencil-body">
          <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
          <path d="m15 5 4 4" />
        </g>
      </svg>
    );
  }
  if (toolId === 'marker') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path className="marker-trail" d="M3 21.5 L 18 21.5" stroke={animPaint} strokeWidth="3" />
        <g className="marker-body">
          <path d="m9 11-6 6v3h9l3-3" />
          <path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" />
        </g>
      </svg>
    );
  }
  if (toolId === 'brush') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path className="brush-trail" d="M3 21 Q 10 18 18 21" stroke={animPaint} strokeWidth="2.8" />
        <g className="brush-body">
          <path d="m14.622 17.897-10.68-2.913" />
          <path d="M18.376 2.622a1 1 0 1 1 3.002 3.002L17.36 9.643a.5.5 0 0 0 0 .707l.944.944a2.41 2.41 0 0 1 0 3.408l-.944.944a.5.5 0 0 1-.707 0L8.354 7.348a.5.5 0 0 1 0-.707l.944-.944a2.41 2.41 0 0 1 3.408 0l.944.944a.5.5 0 0 0 .707 0z" />
          <path d="M9 8c-1.804 2.71-3.97 3.46-6.583 3.948a.507.507 0 0 0-.302.819l7.32 8.883a1 1 0 0 0 1.185.204C12.735 20.405 16 16.792 16 15" />
        </g>
      </svg>
    );
  }
  if (toolId === 'rainbow') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path className="sparkle-main" d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
        <g className="sparkle-sub-1">
          <path d="M5 3v4" />
          <path d="M3 5h4" />
        </g>
        <g className="sparkle-sub-2">
          <path d="M19 17v4" />
          <path d="M17 19h4" />
        </g>
      </svg>
    );
  }
  if (toolId === 'glitter') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path className="glitter-wand" d="M15 4V2m0 14v-2M8 9h2m10 0h2m-4.2-3.8L19 4m-8 8-7 7 2 2 7-7m-1-5.2L11 4m6.8 8.8L19 14" />
        <circle className="glitter-dot" cx="15" cy="9" r="2.2" fill={animPaint} stroke="currentColor" strokeWidth="1.2" />
      </svg>
    );
  }
  if (toolId === 'sticker') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path className="sticker-body" d="M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z" />
        <path className="sticker-peel" d="M15 3v6h6" />
        <path className="sticker-star" d="M10.5 10.5l1.1 2.3 2.5.3-1.8 1.8.4 2.5-2.2-1.2-2.2 1.2.4-2.5-1.8-1.8 2.5-.3 1.1-2.3Z" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path className="eraser-line" d="M22 21H7" stroke={animPaint} strokeWidth="2.6" />
      <g className="eraser-body">
        <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
        <path d="m5 11 9 9" />
      </g>
    </svg>
  );
}
