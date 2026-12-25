export interface ColourSwatch {
  name: string;
  hex: string;
}

export const KID_PALETTE: ColourSwatch[] = [
  { name: 'Cherry Red', hex: '#EF4444' },
  { name: 'Tangerine', hex: '#F97316' },
  { name: 'Sunny Yellow', hex: '#FACC15' },
  { name: 'Lime Green', hex: '#84CC16' },
  { name: 'Grass Green', hex: '#22C55E' },
  { name: 'Mint Teal', hex: '#14B8A6' },
  { name: 'Sky Blue', hex: '#38BDF8' },
  { name: 'Ocean Blue', hex: '#2563EB' },
  { name: 'Grape Purple', hex: '#9333EA' },
  { name: 'Bubblegum Pink', hex: '#EC4899' },
  { name: 'Peach', hex: '#FDBA74' },
  { name: 'Teddy Brown', hex: '#92400E' },
  { name: 'Cloud White', hex: '#FFFFFF' },
  { name: 'Silver Grey', hex: '#94A3B8' },
  { name: 'Midnight Black', hex: '#1E293B' },
];

export const BRUSH_SIZES = [
  { id: 'sm', label: 'Small', radius: 8, dotPx: 12 },
  { id: 'md', label: 'Medium', radius: 18, dotPx: 18 },
  { id: 'lg', label: 'Large', radius: 32, dotPx: 26 },
  { id: 'xl', label: 'Giant', radius: 52, dotPx: 34 },
] as const;

export function hexToRgba(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}
