'use client';

import { useMemo } from 'react';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { PackArt } from '@/components/ui/packs/PackArt';
import { PLAIN_TONE } from '@/components/ui/skins/DressingRoom';
import { equippedToIndices } from '@/lib/friends/indices';
import { packTierForColor } from '@/lib/packs/tiers';
import type { ItemDef } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import type { Cosmetic, GiftLine, Player } from './grants';

export function GiftPreview({
  player, byId, lines, focus, size, className,
}: {
  player: Player | null;
  byId: Record<string, Cosmetic>;
  lines: GiftLine[];
  focus: Cosmetic | null;
  size: number;
  className?: string;
}) {
  const indices = useMemo(() => {
    const look = equippedToIndices(player?.equipped, byId as unknown as Record<string, ItemDef>);
    for (const { item } of lines) {
      if (item.slot !== 'container') look[item.slot] = item.riveIndex;
    }
    return look;
  }, [player?.equipped, byId, lines]);

  return (
    <span
      className={cn('relative grid shrink-0 place-items-center overflow-hidden rounded-2xl', PLAIN_TONE, className)}
      style={{ height: size, minWidth: size }}
    >
      {focus?.slot === 'container' ? (
        <PackArt tier={packTierForColor(focus.riveIndex)} style={{ width: Math.round(size * 0.55) }} />
      ) : (
        <span className="absolute left-1/2 -translate-x-1/2" style={{ bottom: -Math.round(size * 0.1) }}>
          <FrogSnapshot indices={indices} width={Math.round(size * 1.3)} height={Math.round(size * 1.3)} visualOffsetY={0} />
        </span>
      )}
    </span>
  );
}
