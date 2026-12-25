import { argbFromHex, argbFromRgb, hexFromArgb, QuantizerCelebi, Score } from '@material/material-color-utilities';
import { paletteFromSeed, SEASON_PALETTE_SAMPLE_SIZE } from '@/lib/seasonPaletteCore';

const MOST_SEEDS = 5;

export const paletteFromHex = (hex: string) => paletteFromSeed(argbFromHex(hex));

export async function seedsFromPicture(src: string): Promise<string[]> {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = src;
  await image.decode();
  const scale = SEASON_PALETTE_SAMPLE_SIZE / Math.max(image.naturalWidth, image.naturalHeight, 1);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return [];
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const pixels: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 255) pixels.push(argbFromRgb(data[i], data[i + 1], data[i + 2]));
  }
  return Score.score(QuantizerCelebi.quantize(pixels, 128), { desired: MOST_SEEDS, filter: true }).map(hexFromArgb);
}
