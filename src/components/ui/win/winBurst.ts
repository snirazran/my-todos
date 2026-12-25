import confetti from 'canvas-confetti';
import type { Rarity } from '@/lib/skins/catalog';
import { WIN_LOOK } from './winLooks';

const POWER: Record<Rarity, number> = { common: 0.7, uncommon: 0.8, rare: 1, epic: 1.2, legendary: 1.5 };

export function throwWinConfetti(rarity: Rarity, from: DOMRect, zIndex = 10020) {
  const x = (from.left + from.width / 2) / window.innerWidth;
  const y = (from.top + from.height * 0.5) / window.innerHeight;
  const power = POWER[rarity] ?? 1;
  const shared: confetti.Options = {
    colors: WIN_LOOK[rarity].confetti,
    zIndex,
    disableForReducedMotion: true,
    ticks: 170,
    gravity: 0.95,
    decay: 0.9,
  };
  void confetti({ ...shared, particleCount: Math.round(26 * power), spread: 360, startVelocity: 24, scalar: 1.25, shapes: ['star'], origin: { x, y } });
  for (const side of [-1, 1]) {
    void confetti({
      ...shared,
      particleCount: Math.round(24 * power),
      angle: 90 - side * 24,
      spread: 46,
      startVelocity: 40,
      scalar: 1.05,
      shapes: ['square', 'circle', 'star'],
      origin: { x: x + (side * from.width * 0.4) / window.innerWidth, y: y + 0.08 },
    });
  }
}
