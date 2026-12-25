import { packTierForColor, type PackTier } from './tiers';

export const PACK_NAMES: Record<PackTier, string> = {
  simple: 'Dewdrop Pack',
  fancy: 'Moonglow Pack',
  amazing: 'Sunburst Pack',
};

const GIFT_BOX_NAMES = new Set([
  'gift', 'simple gift', 'common gift', 'fancy gift', 'rare gift', 'amazing gift', 'legendary gift',
]);

export function packName({ name, slot, riveIndex }: { name: string; slot: string; riveIndex: number }) {
  return slot === 'container' && GIFT_BOX_NAMES.has(name.trim().toLowerCase()) ? PACK_NAMES[packTierForColor(riveIndex)] : name;
}
