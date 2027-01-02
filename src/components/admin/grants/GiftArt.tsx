import { FurnitureArt } from '@/components/room/FurnitureDepartment';
import { PackArt } from '@/components/ui/packs/PackArt';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { PLAIN_TONE } from '@/components/ui/skins/DressingRoom';
import { packTierForColor } from '@/lib/packs/tiers';
import { cn } from '@/lib/utils';
import type { GiftItem } from './grants';

export function GiftArt({ item, className }: { item: GiftItem; className?: string }) {
  return (
    <span className={cn('relative block aspect-square shrink-0 overflow-hidden rounded-2xl', PLAIN_TONE, className)}>
      {item.kind === 'furniture' ? (
        <FurnitureArt item={item} />
      ) : item.slot === 'container' ? (
        <span className="absolute inset-0 flex items-center justify-center">
          <PackArt tier={packTierForColor(item.riveIndex)} className="w-[58%]" />
        </span>
      ) : (
        <span className="absolute inset-[5%]"><ItemArt item={item} /></span>
      )}
    </span>
  );
}
