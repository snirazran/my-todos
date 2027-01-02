export type SeasonPalette = {
  band: string;
  bandLip: string;
  accent: string;
  accentLip: string;
  onAccent: string;
  soft: string;
  softText: string;
  softTextDark: string;
  tint: string;
  fill: string;
  fillStrong: string;
  onFill: string;
};

export const DEFAULT_SEASON_PALETTE: SeasonPalette = {
  band: '#1f4a2a',
  bandLip: '#13301b',
  accent: '#58a83f',
  accentLip: '#2f6b1f',
  onAccent: '#ffffff',
  soft: 'rgba(88,168,63,0.14)',
  softText: '#2f6b1f',
  softTextDark: '#8fd17f',
  tint: 'rgba(88,168,63,0.07)',
  fill: '#9bd682',
  fillStrong: '#7fc364',
  onFill: '#163a10',
};

export const WINTER_SEASON_PALETTE: SeasonPalette = {
  band: '#003f62',
  bandLip: '#002841',
  accent: '#1c70a5',
  accentLip: '#004b73',
  onAccent: '#ffffff',
  soft: 'rgba(28,112,165,0.14)',
  softText: '#005785',
  softTextDark: '#94ccff',
  tint: 'rgba(28,112,165,0.08)',
  fill: '#94ccff',
  fillStrong: '#7cb6ea',
  onFill: '#002841',
};

export const SEASON_PALETTE_SAMPLE_SIZE = 64;

const PALETTE_KEYS = Object.keys(DEFAULT_SEASON_PALETTE) as (keyof SeasonPalette)[];

export function readSeasonPalette(value: unknown): SeasonPalette | null {
  if (!value || typeof value !== 'object') return null;
  const source = value as Record<string, unknown>;
  const out = {} as SeasonPalette;
  for (const key of PALETTE_KEYS) {
    const entry = source[key];
    if (typeof entry !== 'string' || !entry) return null;
    out[key] = entry;
  }
  return out;
}
