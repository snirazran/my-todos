import type { Rarity } from '@/lib/skins/catalog';

export type PackTier = 'simple' | 'fancy' | 'amazing';

export const PACK_RATIO = 1065 / 720;
export const PACK_TEAR = 130 / 1065;

export const PACK_TIERS: Record<
  PackTier,
  { holo: number; buildUp: number; maxShake: number; sparks: boolean; accent: string }
> = {
  simple: { holo: 0.8, buildUp: 0.3, maxShake: 2, sparks: false, accent: '#e2e8f0' },
  fancy: { holo: 0.6, buildUp: 0.55, maxShake: 3.5, sparks: false, accent: '#c4b5fd' },
  amazing: { holo: 0.5, buildUp: 0.9, maxShake: 5, sparks: true, accent: '#fcd34d' },
};

export const RARITY_LIGHT: Record<Rarity, { ray: string; tint: string }> = {
  common: { ray: '#9CA3AF', tint: '#CBD5E1' },
  uncommon: { ray: '#10B981', tint: '#6EE7B7' },
  rare: { ray: '#38BDF8', tint: '#A5DEFC' },
  epic: { ray: '#7C5CE6', tint: '#B9A6FF' },
  legendary: { ray: '#FFB01F', tint: '#FFE08A' },
};

const BY_COLOR: PackTier[] = ['simple', 'fancy', 'amazing'];

export function packTierForColor(color: number | null | undefined): PackTier {
  return BY_COLOR[Math.min(2, Math.max(0, Math.round(color ?? 0)))];
}

export function packTierForRarity(rarity: Rarity | null | undefined): PackTier {
  if (rarity === 'legendary' || rarity === 'epic') return 'amazing';
  return rarity === 'rare' ? 'fancy' : 'simple';
}

export const packSrc = (tier: PackTier) => `/packs/pack-${tier}-holo.webp`;
export const packLargeSrc = (tier: PackTier) => `/packs/pack-${tier}-large.webp`;

export const PACK_REST: Record<PackTier, { shine: number; strength: number; glare: number }> = {
  simple: { shine: -0.6, strength: 1.12, glare: 0.3 },
  fancy: { shine: -0.6, strength: 0.84, glare: 0.3 },
  amazing: { shine: -0.6, strength: 0.55, glare: 0.3 },
};

export const PACK_PALETTE: Record<PackTier, string[]> = {
  simple: ['#FFFFFF', '#E9EDF5', '#F6D9EA', '#D5EEF2'],
  fancy: ['#C9A8F5', '#F1E4FF', '#A77BEA', '#FFFFFF'],
  amazing: ['#F3C24B', '#FFE9A6', '#D99A2B', '#FFFFFF'],
};
