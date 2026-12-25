import { describe, expect, it } from 'vitest';
import { buildLineArtMask, scanlineFloodFill } from './floodFill';

describe('scanlineFloodFill', () => {
  it('fills enclosed region without leaking past line-art wall', () => {
    const w = 10;
    const h = 10;
    const color = new Uint8ClampedArray(w * h * 4).fill(255);
    const lineRgba = new Uint8ClampedArray(w * h * 4);

    // Draw a vertical wall at x = 5
    for (let y = 0; y < h; y++) {
      const o = (y * w + 5) * 4;
      lineRgba[o + 3] = 255;
    }
    const mask = buildLineArtMask(lineRgba);

    const changed = scanlineFloodFill(color, mask, w, h, 2, 2, [255, 0, 0, 255]);
    expect(changed).toBe(true);

    // Left side should be red
    expect(color[(2 * w + 2) * 4]).toBe(255);
    expect(color[(2 * w + 2) * 4 + 1]).toBe(0);

    // Right side past wall (x = 7) must remain white
    expect(color[(2 * w + 7) * 4]).toBe(255);
    expect(color[(2 * w + 7) * 4 + 1]).toBe(255);
    expect(color[(2 * w + 7) * 4 + 2]).toBe(255);
  });

  it('does nothing when tapping directly on an outline wall', () => {
    const w = 8;
    const h = 8;
    const color = new Uint8ClampedArray(w * h * 4).fill(255);
    const lineRgba = new Uint8ClampedArray(w * h * 4);
    lineRgba[(3 * w + 3) * 4 + 3] = 255;
    const mask = buildLineArtMask(lineRgba);

    const changed = scanlineFloodFill(color, mask, w, h, 3, 3, [0, 128, 255, 255]);
    expect(changed).toBe(false);
  });
});
