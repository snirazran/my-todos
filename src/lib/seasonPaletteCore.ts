import {
  argbFromRgb,
  DislikeAnalyzer,
  Hct,
  hexFromArgb,
  QuantizerCelebi,
  Score,
  TonalPalette,
} from '@material/material-color-utilities';
import type { SeasonPalette } from '@/lib/seasonPaletteBase';

export { DEFAULT_SEASON_PALETTE, SEASON_PALETTE_SAMPLE_SIZE, readSeasonPalette } from '@/lib/seasonPaletteBase';
export type { SeasonPalette };

export const SEASON_PALETTE_VERSION = 4;

const FALLBACK_SEED = argbFromRgb(88, 168, 63);

function rgba(argb: number, alpha: number) {
  return `rgba(${(argb >> 16) & 255},${(argb >> 8) & 255},${argb & 255},${alpha})`;
}

const DEEP_HUES: [number, number][] = [
  [0, -8],
  [30, 14],
  [60, 46],
  [85, 63],
  [105, 76],
  [125, 132],
  [360, 352],
];

function deepHue(hue: number) {
  const next = DEEP_HUES.findIndex(([at]) => at >= hue);
  if (next <= 0) return DEEP_HUES[0][1] + 360;
  const [fromAt, from] = DEEP_HUES[next - 1];
  const [toAt, to] = DEEP_HUES[next];
  return (from + ((hue - fromAt) / (toAt - fromAt)) * (to - from) + 360) % 360;
}

export function paletteFromSeed(seed: number): SeasonPalette {
  const hct = DislikeAnalyzer.fixIfDisliked(Hct.fromInt(seed));
  const sunny = Math.max(0, 1 - Math.abs(hct.hue - 95) / 25);
  const light = TonalPalette.fromHueAndChroma(
    hct.hue - sunny * 9,
    Math.min(Math.max(hct.chroma, 28), 40),
  );
  const deep = TonalPalette.fromHueAndChroma(
    deepHue(hct.hue),
    Math.min(Math.max(hct.chroma, 28), 44),
  );
  const accentArgb = deep.tone(45);
  return {
    band: hexFromArgb(deep.tone(25)),
    bandLip: hexFromArgb(deep.tone(15)),
    accent: hexFromArgb(accentArgb),
    accentLip: hexFromArgb(deep.tone(30)),
    onAccent: '#ffffff',
    soft: rgba(accentArgb, 0.14),
    softText: hexFromArgb(deep.tone(35)),
    softTextDark: hexFromArgb(light.tone(80 + sunny * 6)),
    tint: rgba(accentArgb, 0.08),
    fill: hexFromArgb(light.tone(80 + sunny * 6)),
    fillStrong: hexFromArgb(light.tone(72 + sunny * 6)),
    onFill: hexFromArgb(deep.tone(15)),
  };
}

export function paletteFromPixels(data: ArrayLike<number>): SeasonPalette {
  const pixels: number[] = [];
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] < 255) continue;
    pixels.push(argbFromRgb(data[i], data[i + 1], data[i + 2]));
  }
  const [seed] = Score.score(QuantizerCelebi.quantize(pixels, 128), {
    desired: 1,
    fallbackColorARGB: FALLBACK_SEED,
  });
  return paletteFromSeed(seed ?? FALLBACK_SEED);
}
