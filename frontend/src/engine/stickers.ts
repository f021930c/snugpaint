import type { StickerId } from '../types';

export interface StickerDef {
  id: StickerId;
  label: string;
  emoji: string;
  bg: string;
}

export const KID_STICKERS: StickerDef[] = [
  { id: 'star', label: 'Star', emoji: '⭐', bg: '#FEF9C3' },
  { id: 'heart', label: 'Heart', emoji: '❤️', bg: '#FFE4E6' },
  { id: 'rainbow', label: 'Rainbow', emoji: '🌈', bg: '#E0F2FE' },
  { id: 'crown', label: 'Crown', emoji: '👑', bg: '#FEF3C7' },
  { id: 'sun', label: 'Smiley Sun', emoji: '☀️', bg: '#FFEDD5' },
  { id: 'paw', label: 'Paw Print', emoji: '🐾', bg: '#F3E8FF' },
  { id: 'flower', label: 'Flower', emoji: '🌸', bg: '#FCE7F3' },
  { id: 'butterfly', label: 'Butterfly', emoji: '🦋', bg: '#DBEAFE' },
];

/**
 * Draws a crisp, cheerful, kid-friendly vector sticker centered at (x, y)
 * directly onto the colouring canvas so it is undoable, auto-saved, and printable.
 */
export function drawStickerOnCanvas(
  ctx: CanvasRenderingContext2D,
  stickerId: StickerId,
  x: number,
  y: number,
  radius = 48,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft white sticker border backing so stickers pop over any colour
  const outline = (fn: () => void) => {
    ctx.save();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = radius * 0.24;
    fn();
    ctx.stroke();
    ctx.restore();
  };

  if (stickerId === 'star') {
    const drawStarPath = () => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? radius : radius * 0.46;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    outline(drawStarPath);
    drawStarPath();
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = radius * 0.08;
    ctx.stroke();
    // Cute smiley eyes & smile
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(-radius * 0.16, -radius * 0.04, radius * 0.075, 0, Math.PI * 2);
    ctx.arc(radius * 0.16, -radius * 0.04, radius * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = radius * 0.06;
    ctx.beginPath();
    ctx.arc(0, radius * 0.05, radius * 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (stickerId === 'heart') {
    const drawHeartPath = () => {
      const s = radius * 0.95;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.78);
      ctx.bezierCurveTo(-s * 1.15, s * 0.1, -s * 0.95, -s * 0.88, 0, -s * 0.28);
      ctx.bezierCurveTo(s * 0.95, -s * 0.88, s * 1.15, s * 0.1, 0, s * 0.78);
      ctx.closePath();
    };
    outline(drawHeartPath);
    drawHeartPath();
    ctx.fillStyle = '#FB7185';
    ctx.fill();
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = radius * 0.08;
    ctx.stroke();
    // Gloss highlight
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(-radius * 0.34, -radius * 0.22, radius * 0.14, radius * 0.24, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (stickerId === 'rainbow') {
    const bands = [
      { r: radius * 0.96, c: '#EF4444' },
      { r: radius * 0.8, c: '#F97316' },
      { r: radius * 0.64, c: '#FACC15' },
      { r: radius * 0.48, c: '#22C55E' },
      { r: radius * 0.32, c: '#38BDF8' },
    ];
    // White backing arc
    ctx.beginPath();
    ctx.arc(0, radius * 0.35, radius * 1.06, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    for (const b of bands) {
      ctx.beginPath();
      ctx.arc(0, radius * 0.35, b.r, Math.PI, 0);
      ctx.strokeStyle = b.c;
      ctx.lineWidth = radius * 0.17;
      ctx.stroke();
    }
    // Fluffy white clouds at ends
    const drawCloud = (cx: number) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = radius * 0.06;
      ctx.beginPath();
      ctx.arc(cx - radius * 0.16, radius * 0.38, radius * 0.2, 0, Math.PI * 2);
      ctx.arc(cx, radius * 0.28, radius * 0.24, 0, Math.PI * 2);
      ctx.arc(cx + radius * 0.16, radius * 0.38, radius * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    drawCloud(-radius * 0.68);
    drawCloud(radius * 0.68);
  } else if (stickerId === 'crown') {
    const drawCrownPath = () => {
      const r = radius;
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, r * 0.52);
      ctx.lineTo(-r * 0.92, -r * 0.32);
      ctx.lineTo(-r * 0.4, r * 0.04);
      ctx.lineTo(0, -r * 0.62);
      ctx.lineTo(r * 0.4, r * 0.04);
      ctx.lineTo(r * 0.92, -r * 0.32);
      ctx.lineTo(r * 0.82, r * 0.52);
      ctx.closePath();
    };
    outline(drawCrownPath);
    drawCrownPath();
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = radius * 0.08;
    ctx.stroke();
    // Jewels
    const jewels = [
      { x: -radius * 0.42, y: radius * 0.26, c: '#3B82F6' },
      { x: 0, y: radius * 0.2, c: '#EC4899' },
      { x: radius * 0.42, y: radius * 0.26, c: '#22C55E' },
    ];
    for (const j of jewels) {
      ctx.fillStyle = j.c;
      ctx.beginPath();
      ctx.arc(j.x, j.y, radius * 0.11, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (stickerId === 'sun') {
    // Sun rays
    ctx.strokeStyle = '#F97316';
    ctx.lineWidth = radius * 0.13;
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI * 2) / 10;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * radius * 0.68, Math.sin(a) * radius * 0.68);
      ctx.lineTo(Math.cos(a) * radius * 0.98, Math.sin(a) * radius * 0.98);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.56, 0, Math.PI * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.strokeStyle = '#EA580C';
    ctx.lineWidth = radius * 0.08;
    ctx.stroke();
    // Happy face
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(-radius * 0.17, -radius * 0.08, radius * 0.075, 0, Math.PI * 2);
    ctx.arc(radius * 0.17, -radius * 0.08, radius * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = radius * 0.06;
    ctx.beginPath();
    ctx.arc(0, radius * 0.04, radius * 0.17, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (stickerId === 'paw') {
    const pads = [
      { x: 0, y: radius * 0.24, rx: radius * 0.44, ry: radius * 0.36, rot: 0 },
      { x: -radius * 0.52, y: -radius * 0.16, rx: radius * 0.19, ry: radius * 0.25, rot: -0.35 },
      { x: -radius * 0.18, y: -radius * 0.46, rx: radius * 0.19, ry: radius * 0.26, rot: -0.1 },
      { x: radius * 0.18, y: -radius * 0.46, rx: radius * 0.19, ry: radius * 0.26, rot: 0.1 },
      { x: radius * 0.52, y: -radius * 0.16, rx: radius * 0.19, ry: radius * 0.25, rot: 0.35 },
    ];
    for (const p of pads) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = radius * 0.16;
      ctx.stroke();
      ctx.fillStyle = '#A855F7';
      ctx.fill();
      ctx.strokeStyle = '#7E22CE';
      ctx.lineWidth = radius * 0.06;
      ctx.stroke();
      ctx.restore();
    }
  } else if (stickerId === 'flower') {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * radius * 0.46, Math.sin(a) * radius * 0.46, radius * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = '#F472B6';
      ctx.fill();
      ctx.strokeStyle = '#DB2777';
      ctx.lineWidth = radius * 0.07;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = radius * 0.07;
    ctx.stroke();
  } else if (stickerId === 'butterfly') {
    const wings = [
      { x: -radius * 0.44, y: -radius * 0.24, rx: radius * 0.44, ry: radius * 0.34, rot: -0.35, c: '#38BDF8' },
      { x: radius * 0.44, y: -radius * 0.24, rx: radius * 0.44, ry: radius * 0.34, rot: 0.35, c: '#38BDF8' },
      { x: -radius * 0.34, y: radius * 0.26, rx: radius * 0.32, ry: radius * 0.26, rot: 0.3, c: '#A855F7' },
      { x: radius * 0.34, y: radius * 0.26, rx: radius * 0.32, ry: radius * 0.26, rot: -0.3, c: '#A855F7' },
    ];
    for (const w of wings) {
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.rotate(w.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, w.rx, w.ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = w.c;
      ctx.fill();
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = radius * 0.07;
      ctx.stroke();
      ctx.restore();
    }
    // Body
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.13, radius * 0.48, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
  }

  ctx.restore();
}
