import { FlyMark } from '@/components/ui/FlyAmount';
import { Icon } from '@/components/ui/Icon';
import { PackArt } from '@/components/ui/packs/PackArt';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { packTierForColor } from '@/lib/packs/tiers';
import type { PeekItem, PeekPrize } from './prizePeek';

export function PieceArt({ item }: { item: PeekItem }) {
  if (item.kind === 'background' || item.slot === 'background') {
    return item.imageUrl ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={item.imageUrl} alt="" draggable={false} className="absolute inset-0 size-full rounded-[inherit] object-cover" />
    ) : null;
  }
  if (item.kind === 'furniture' || item.imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.imageUrl} alt="" draggable={false} className="absolute inset-[9%] size-[82%] object-contain" />;
  }
  if (item.slot === 'container') {
    return (
      <span className="absolute inset-0 flex items-center justify-center">
        <PackArt tier={packTierForColor(item.riveIndex)} className="h-[88%]" />
      </span>
    );
  }
  return (
    <span className="absolute inset-[6%] overflow-hidden rounded-[inherit]">
      <ItemArt item={item} />
    </span>
  );
}

export function PrizeThumb({ prize }: { prize: PeekPrize }) {
  if (prize.kind === 'item') return <PieceArt item={prize.item} />;
  if (prize.kind === 'mystery') {
    return prize.pool[0] ? <PieceArt item={prize.pool[0]} /> : <Icon name="wardrobe" className="absolute inset-[14%] size-[72%]" />;
  }
  return (
    <span className="absolute inset-0 grid place-items-center">
      {prize.kind === 'flies' ? <FlyMark size={34} /> : <Icon name="lilyPad" className="size-[72%]" />}
    </span>
  );
}
