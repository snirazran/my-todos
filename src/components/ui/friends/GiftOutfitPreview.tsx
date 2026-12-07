'use client';

import { Gift } from 'lucide-react';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { ItemArt } from '@/components/ui/skins/ItemArt';

type PreviewItem = { slot: string; riveIndex: number };

/** Grids share static frames; Rive initialization waits for the sheet to settle. */
export function GiftOutfitPreview({ item, ready }: { item?: PreviewItem | null; ready: boolean }) {
  if (!item || (item.slot === 'container' && !ready)) {
    return <span className="flex h-full w-full items-center justify-center text-muted-foreground"><Gift className="h-7 w-7" aria-hidden /></span>;
  }
  return (
    <span data-preview-ready={ready} className="flex h-full w-full items-center justify-center overflow-hidden">
      {item.slot === 'container' ? (
        <GiftRive width={150} height={150} color={item.riveIndex} isMilestone={false} paused />
      ) : (
        <span className="relative h-full w-full"><ItemArt item={item} /></span>
      )}
    </span>
  );
}
