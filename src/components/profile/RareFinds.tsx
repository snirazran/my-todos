import { ChevronRight } from 'lucide-react';
import { ItemArt, TileArt } from '@/components/ui/skins/DressingRoom';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import type { ProfileStory } from '@/lib/profile/profile';
import { cn } from '@/lib/utils';
import { ProfileCard } from './ProfileCard';

export function RareFinds({ closet, onOpenCloset }: { closet: ProfileStory['closet']; onOpenCloset: () => void }) {
  if (!closet.owned) return null;
  return (
    <ProfileCard title="Best of your closet">
      <ul className="grid grid-cols-3 gap-2.5 px-4 pt-4">
        {closet.showcase.map((item) => (
          <li key={item.id} className="min-w-0 text-center">
            <TileArt rarity={item.rarity}><span className="absolute inset-[9%]"><ItemArt item={item} /></span></TileArt>
            <p className="mt-2 text-balance text-[13px] font-black leading-tight">{item.name}</p>
            <p className={cn('mt-0.5 text-xs font-bold', item.favorite ? 'text-primary' : RARITY_CONFIG[item.rarity].text)}>
              {item.favorite ? 'Most worn' : RARITY_CONFIG[item.rarity].label}
            </p>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onOpenCloset}
        className="mt-3 flex min-h-12 w-full items-center justify-between gap-2 border-t border-border/60 px-4 text-left text-sm font-bold hover:bg-accent/50 focus-visible:outline-primary">
        {closet.owned.toLocaleString()} {closet.owned === 1 ? 'outfit' : 'outfits'} in your closet
        <ChevronRight aria-hidden className="size-[18px] text-muted-foreground" />
      </button>
    </ProfileCard>
  );
}
