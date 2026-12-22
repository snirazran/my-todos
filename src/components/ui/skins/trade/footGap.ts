import type { Box } from './tradeEntry';

const SIZE = 96;
const SOLID = 200;
const TYPICAL = 0.25;

const known = new Map<string, number>();

function measure(host: Element): number | null {
  const art = host.querySelector<HTMLImageElement | HTMLCanvasElement>('img, canvas');
  if (!art) return null;
  const isImage = art instanceof HTMLImageElement;
  const artWidth = isImage ? art.naturalWidth : art.width;
  const artHeight = isImage ? art.naturalHeight : art.height;
  if (!artWidth || !artHeight || (isImage && !art.complete)) return null;
  const outer = host.getBoundingClientRect();
  const inner = art.getBoundingClientRect();
  if (!outer.height || !inner.height) return null;
  const below = outer.bottom - inner.bottom;
  if (getComputedStyle(art).objectFit === 'cover') return Math.max(0, below / outer.height);
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  const fit = Math.min(inner.width / artWidth, inner.height / artHeight);
  const width = (artWidth * fit * SIZE) / inner.width;
  const height = (artHeight * fit * SIZE) / inner.height;
  try {
    context.drawImage(art, (SIZE - width) / 2, (SIZE - height) / 2, width, height);
    const { data } = context.getImageData(0, 0, SIZE, SIZE);
    for (let row = SIZE - 1; row >= 0; row -= 1) {
      let solid = 0;
      for (let column = 0; column < SIZE; column += 1) {
        if (data[(row * SIZE + column) * 4 + 3] > SOLID) solid += 1;
      }
      if (solid > 2) return (below + ((SIZE - 1 - row) / SIZE) * inner.height) / outer.height;
    }
  } catch {
    return TYPICAL;
  }
  return null;
}

export const footGap = (key: string) => known.get(key) ?? TYPICAL;

export function learnFootGap(key: string, host: Element) {
  if (known.has(key)) return false;
  const gap = measure(host);
  if (gap === null) return false;
  known.set(key, gap);
  return true;
}

export const seated = (box: Box, key: string): Box => ({ ...box, top: box.top + box.height * footGap(key) });
