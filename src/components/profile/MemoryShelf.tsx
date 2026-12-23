import { ChevronRight } from 'lucide-react';
import { MemoryArt } from '@/components/ui/memories/MemoryArt';
import { keepsakeName, type EarnedKeepsake } from '@/lib/friends/social';
import { ProfileCard } from './ProfileCard';

const SHOWN = 6;

export function MemoryShelf({ memories, onOpen }: { memories: EarnedKeepsake[]; onOpen: () => void }) {
  return (
    <ProfileCard title="Memories with friends" aside={memories.length > 0 ? memories.length : undefined}>
      {memories.length > 0 ? (
        <ul className="grid grid-cols-3 gap-x-2 gap-y-4 px-3 pb-4 pt-4">
          {memories.slice(0, SHOWN).map((memory) => (
            <li key={memory.id} className="flex min-w-0 flex-col items-center text-center">
              <MemoryArt id={memory.id} className="size-[84px]" />
              <span className="mt-1.5 text-balance text-[13px] font-black leading-tight">{keepsakeName(memory.id)}</span>
              {memory.partnerName && <bdi className="mt-0.5 max-w-full truncate text-xs font-bold text-muted-foreground">{memory.partnerName}</bdi>}
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex items-center gap-3 p-4">
          <MemoryArt id="first-duo" faded className="size-16" />
          <p className="text-[14px] font-bold leading-snug">Finish one goal with a friend to make your first memory.</p>
        </div>
      )}
      <button type="button" onClick={onOpen}
        className="flex min-h-12 w-full items-center justify-between gap-2 border-t border-border/60 px-4 text-left text-sm font-bold hover:bg-accent/50 focus-visible:outline-primary">
        Open your album
        <ChevronRight aria-hidden className="size-[18px] text-muted-foreground" />
      </button>
    </ProfileCard>
  );
}
