/**
 * Build a binary wall mask from the normalized line-art RGBA image data.
 * Any pixel with alpha >= threshold acts as a flood-fill boundary.
 */
export function buildLineArtMask(lineArtRgba: Uint8ClampedArray, alphaThreshold = 68): Uint8Array {
  const pixelCount = lineArtRgba.length >>> 2;
  const mask = new Uint8Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    if (lineArtRgba[(i << 2) + 3] >= alphaThreshold) {
      mask[i] = 1;
    }
  }
  return mask;
}

/**
 * Fast iterative scanline flood-fill on RGBA pixel buffer.
 * Respects lineArtMask boundaries and dilates 1px under anti-aliased outlines
 * so there are zero white halos between colour and black lines.
 */
export function scanlineFloodFill(
  colorData: Uint8ClampedArray,
  lineArtMask: Uint8Array,
  width: number,
  height: number,
  startX: number,
  startY: number,
  fillRgba: [number, number, number, number],
  tolerance = 30,
): boolean {
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return false;

  const startIdx = sy * width + sx;
  if (lineArtMask[startIdx] === 1) return false;

  const p0 = startIdx << 2;
  const sr = colorData[p0];
  const sg = colorData[p0 + 1];
  const sb = colorData[p0 + 2];
  const sa = colorData[p0 + 3];

  const [fr, fg, fb, fa] = fillRgba;
  if (sr === fr && sg === fg && sb === fb && sa === fa) {
    return false;
  }

  const visited = new Uint8Array(width * height);

  const matches = (idx: number): boolean => {
    if (visited[idx] || lineArtMask[idx]) return false;
    const o = idx << 2;
    return (
      Math.abs(colorData[o] - sr) <= tolerance &&
      Math.abs(colorData[o + 1] - sg) <= tolerance &&
      Math.abs(colorData[o + 2] - sb) <= tolerance &&
      Math.abs(colorData[o + 3] - sa) <= tolerance
    );
  };

  const stack: number[] = [sx, sy];
  let filledAny = false;
  let minX = sx;
  let maxX = sx;
  let minY = sy;
  let maxY = sy;

  while (stack.length > 0) {
    const y = stack.pop()!;
    let x = stack.pop()!;

    let rowOffset = y * width;
    while (x >= 0 && matches(rowOffset + x)) {
      x--;
    }
    x++;

    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (x < minX) minX = x;

    let spanAbove = false;
    let spanBelow = false;

    while (x < width && matches(rowOffset + x)) {
      const idx = rowOffset + x;
      visited[idx] = 1;
      const o = idx << 2;
      colorData[o] = fr;
      colorData[o + 1] = fg;
      colorData[o + 2] = fb;
      colorData[o + 3] = fa;
      filledAny = true;

      if (y > 0) {
        const upMatch = matches(idx - width);
        if (!spanAbove && upMatch) {
          stack.push(x, y - 1);
          spanAbove = true;
        } else if (spanAbove && !upMatch) {
          spanAbove = false;
        }
      }

      if (y < height - 1) {
        const downMatch = matches(idx + width);
        if (!spanBelow && downMatch) {
          stack.push(x, y + 1);
          spanBelow = true;
        } else if (spanBelow && !downMatch) {
          spanBelow = false;
        }
      }

      x++;
    }
    if (x - 1 > maxX) maxX = x - 1;
  }

  if (!filledAny) return false;

  // 1px edge dilation into adjacent outline pixels (bounded to filled region bbox for speed)
  const yStart = Math.max(1, minY - 1);
  const yEnd = Math.min(height - 2, maxY + 1);
  const xStart = Math.max(1, minX - 1);
  const xEnd = Math.min(width - 2, maxX + 1);
  for (let y = yStart; y <= yEnd; y++) {
    const row = y * width;
    for (let x = xStart; x <= xEnd; x++) {
      const idx = row + x;
      if (lineArtMask[idx] === 1 && (visited[idx - 1] || visited[idx + 1] || visited[idx - width] || visited[idx + width])) {
        const o = idx << 2;
        colorData[o] = fr;
        colorData[o + 1] = fg;
        colorData[o + 2] = fb;
        colorData[o + 3] = fa;
      }
    }
  }

  return true;
}

/**
 * Computes a binary region mask (non-zero = inside the enclosed line-art region containing startX, startY)
 * with 1px anti-alias dilation under black outlines so "Stay Inside the Lines" strokes never leave white halos.
 */
export function computeRegionMask(
  lineArtMask: Uint8Array,
  width: number,
  height: number,
  startX: number,
  startY: number,
): Uint8Array | null {
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return null;

  const startIdx = sy * width + sx;
  if (lineArtMask[startIdx] === 1) return null;

  const region = new Uint8Array(width * height);
  const stack: number[] = [sx, sy];
  let minX = sx;
  let maxX = sx;
  let minY = sy;
  let maxY = sy;

  while (stack.length > 0) {
    const y = stack.pop()!;
    let x = stack.pop()!;
    const rowOffset = y * width;

    while (x >= 0 && !region[rowOffset + x] && !lineArtMask[rowOffset + x]) {
      x--;
    }
    x++;

    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (x < minX) minX = x;

    let spanAbove = false;
    let spanBelow = false;

    while (x < width && !region[rowOffset + x] && !lineArtMask[rowOffset + x]) {
      const idx = rowOffset + x;
      region[idx] = 1;

      if (y > 0) {
        const up = idx - width;
        const upOpen = !region[up] && !lineArtMask[up];
        if (!spanAbove && upOpen) {
          stack.push(x, y - 1);
          spanAbove = true;
        } else if (spanAbove && !upOpen) {
          spanAbove = false;
        }
      }

      if (y < height - 1) {
        const down = idx + width;
        const downOpen = !region[down] && !lineArtMask[down];
        if (!spanBelow && downOpen) {
          stack.push(x, y + 1);
          spanBelow = true;
        } else if (spanBelow && !downOpen) {
          spanBelow = false;
        }
      }
      x++;
    }
    if (x - 1 > maxX) maxX = x - 1;
  }

  // In-place 1px dilation (value 2) bounded to region bbox — avoids second full-frame allocation
  const yStart = Math.max(1, minY - 1);
  const yEnd = Math.min(height - 2, maxY + 1);
  const xStart = Math.max(1, minX - 1);
  const xEnd = Math.min(width - 2, maxX + 1);
  for (let y = yStart; y <= yEnd; y++) {
    const row = y * width;
    for (let x = xStart; x <= xEnd; x++) {
      const idx = row + x;
      if (region[idx]) continue;
      if (
        region[idx - 1] === 1 ||
        region[idx + 1] === 1 ||
        region[idx - width] === 1 ||
        region[idx + width] === 1
      ) {
        region[idx] = 2;
      }
    }
  }

  return region;
}
