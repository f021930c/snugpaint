import { Eraser, Highlighter, PaintBucket, Paintbrush, Pencil, Sparkles } from 'lucide-react';
import type { ToolId } from '../types';

interface CuteToolIconProps {
  toolId: ToolId;
  selectedColor: string;
  playing: boolean;
}

function resolveStrokePaint(selectedColor: string, gradId: string): string {
  const c = (selectedColor || '').trim().toUpperCase();
  if (!c || c === '#FFFFFF' || c === '#FFF') {
    return `url(#${gradId})`;
  }
  return c;
}

export function CuteToolIcon({ toolId, selectedColor, playing }: CuteToolIconProps) {
  const gradId = `snug-rb-${toolId}`;
  const paint = resolveStrokePaint(selectedColor, gradId);

  if (toolId === 'rainbow') {
    return (
      <Sparkles
        className={`h-6 w-6 sm:h-7 sm:w-7 transition-transform duration-200 hover-tool-rainbow ${
          playing ? 'animate-tool-rainbow' : ''
        }`}
      />
    );
  }

  const iconClass = 'relative z-10 h-6 w-6 sm:h-7 sm:w-7';

  return (
    <div
      className={`relative flex h-full w-full items-center justify-center ${
        playing ? 'snug-tool-playing' : ''
      }`}
    >
      {/* Animated stroke / spill overlay — hidden at rest, appears ONLY on mouse-over or click */}
      <svg
        viewBox="0 0 56 56"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute -inset-1 h-[calc(100%+8px)] w-[calc(100%+8px)] overflow-visible"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#EF4444" />
            <stop offset="28%" stopColor="#FACC15" />
            <stop offset="56%" stopColor="#22C55E" />
            <stop offset="80%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
        </defs>

        {toolId === 'bucket' && (
          <>
            {/* Wide paint puddle spilling on the floor */}
            <ellipse
              cx="22"
              cy="49"
              rx="18"
              ry="4.2"
              fill={paint}
              className="snug-bucket-puddle"
            />
            {/* Pouring paint stream */}
            <path
              d="M19 30 Q15.5 39 19 48"
              stroke={paint}
              strokeWidth="4.6"
              strokeLinecap="round"
              className="snug-bucket-stream"
            />
          </>
        )}

        {toolId === 'crayon' && (
          <path
            d="M9 44 Q19 31 28 42 T47 37"
            stroke={paint}
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
            className="snug-scribble-line"
          />
        )}

        {toolId === 'marker' && (
          <path
            d="M9 43 Q20 31 29 42 T47 36"
            stroke={paint}
            strokeOpacity="0.48"
            strokeWidth="7.5"
            strokeLinecap="round"
            fill="none"
            className="snug-scribble-line"
          />
        )}

        {toolId === 'brush' && (
          <path
            d="M9 44 Q20 31 29 42 T47 37"
            stroke={paint}
            strokeOpacity="0.76"
            strokeWidth="6.5"
            strokeLinecap="round"
            fill="none"
            className="snug-scribble-line"
          />
        )}

        {toolId === 'eraser' && (
          <path
            d="M9 43 Q19 31 28 42 T47 37"
            stroke="#64748B"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
            className="snug-erase-line"
          />
        )}
      </svg>

      {/* Clean original Lucide icon at rest, animating smoothly on hover & click */}
      {toolId === 'bucket' && <PaintBucket className={`${iconClass} snug-bucket-body`} />}
      {toolId === 'crayon' && <Pencil className={`${iconClass} snug-pencil-body`} />}
      {toolId === 'marker' && <Highlighter className={`${iconClass} snug-marker-body`} />}
      {toolId === 'brush' && <Paintbrush className={`${iconClass} snug-brush-body`} />}
      {toolId === 'eraser' && <Eraser className={`${iconClass} snug-eraser-body`} />}
    </div>
  );
}
