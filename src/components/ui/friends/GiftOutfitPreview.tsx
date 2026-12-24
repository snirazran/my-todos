'use client';

import { Gift } from 'lucide-react';
import { PackArt } from '@/components/ui/packs/PackArt';
import { packTierForColor } from '@/lib/packs/tiers';
import { ItemArt } from '@/components/ui/skins/ItemArt';

type PreviewItem = { slot: string; riveIndex: number };

export function GiftOutfitPreview({ item, ready }: { item?: PreviewItem | null; ready: boolean }) {
  if (!item) {
    return <span className="flex h-full w-full items-center justify-center text-muted-foreground"><Gift className="h-7 w-7" aria-hidden /></span>;
  }
  return (
    <span data-preview-ready={ready} className="flex h-full w-full items-center justify-center overflow-hidden">
      {item.slot === 'container' ? (
        <PackArt tier={packTierForColor(item.riveIndex)} className="h-[86%]" />
      ) : (
        <span className="relative h-full w-full"><ItemArt item={item} /></span>
      )}
    </span>
  );
}
