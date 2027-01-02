'use client';

import { useMemo } from 'react';
import { RoomPreview } from '@/components/room/RoomPreview';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { PackArt } from '@/components/ui/packs/PackArt';
import { PLAIN_TONE } from '@/components/ui/skins/DressingRoom';
import { equippedToIndices } from '@/lib/friends/indices';
import { packTierForColor } from '@/lib/packs/tiers';
import { DEFAULT_ROOM_LOOK, normalizeRoomLook } from '@/lib/room/catalog';
import { placeFurniture } from '@/lib/room/furniture';
import type { ItemDef } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import type { GiftItem, GiftLine, Player } from './grants';

type Props = {
  player: Player | null;
  byId: Record<string, GiftItem>;
  lines: GiftLine[];
  focus: GiftItem | null;
  size: number;
  className?: string;
};

const focusLast = (lines: GiftLine[], focus: GiftItem | null) =>
  [...lines].sort((a, b) => Number(a.item.id === focus?.id) - Number(b.item.id === focus?.id));

function useOutfit({ player, byId, lines, focus }: Pick<Props, 'player' | 'byId' | 'lines' | 'focus'>) {
  return useMemo(() => {
    const look = equippedToIndices(player?.equipped, byId as unknown as Record<string, ItemDef>);
    for (const { item } of focusLast(lines, focus)) {
      if (item.kind === 'item' && item.slot !== 'container') look[item.slot] = item.riveIndex;
    }
    return look;
  }, [player?.equipped, byId, lines, focus]);
}

export function RoomGiftPreview({ size, className, ...gift }: Props) {
  const { player, lines, focus } = gift;
  const indices = useOutfit(gift);
  const look = useMemo(
    () =>
      focusLast(lines, focus).reduce(
        (room, { item }) => (item.kind === 'furniture' ? placeFurniture(room, item) : room),
        normalizeRoomLook(player?.roomLook ?? DEFAULT_ROOM_LOOK),
      ),
    [player?.roomLook, lines, focus],
  );
  return (
    <span className={cn('relative block shrink-0 overflow-hidden rounded-2xl', PLAIN_TONE, className)} style={{ height: size }}>
      <RoomPreview look={look} spot={focus?.kind === 'furniture' ? focus.spot : 'room'} frogIndices={indices} night={false} />
    </span>
  );
}

export function FrogPreview({ size, className, ...gift }: Props) {
  const { focus } = gift;
  const indices = useOutfit(gift);

  return (
    <span
      className={cn('relative grid shrink-0 place-items-center overflow-hidden rounded-2xl', PLAIN_TONE, className)}
      style={{ height: size, minWidth: size }}
    >
      {focus?.kind === 'item' && focus.slot === 'container' ? (
        <PackArt tier={packTierForColor(focus.riveIndex)} style={{ width: Math.round(size * 0.55) }} />
      ) : (
        <span className="absolute left-1/2 -translate-x-1/2" style={{ bottom: -Math.round(size * 0.1) }}>
          <FrogSnapshot indices={indices} width={Math.round(size * 1.3)} height={Math.round(size * 1.3)} visualOffsetY={0} />
        </span>
      )}
    </span>
  );
}
