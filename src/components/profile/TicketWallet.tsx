import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DragScrollRow } from '@/components/ui/DragScrollRow';
import { TrainMarker } from '@/components/ui/PondMeter';
import { ADVENTURE_ENERGY_MAX } from '@/lib/adventure/adventure';
import { storyEpisodeAt } from '@/lib/adventure/story';
import { hapticSelect } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { ProfileCard } from './ProfileCard';
import styles from './Profile.module.css';

const MAX_TICKETS = 30;

function SwipeIsland({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const stop = (event: Event) => event.stopPropagation();
    node.addEventListener('pointerdown', stop);
    node.addEventListener('touchstart', stop, { passive: true });
    return () => {
      node.removeEventListener('pointerdown', stop);
      node.removeEventListener('touchstart', stop);
    };
  }, []);
  return <div ref={ref}>{children}</div>;
}

export function TicketWallet({ tickets, storiesHeard, frogName }: {
  tickets: number;
  storiesHeard: number;
  frogName: string;
}) {
  const [selected, setSelected] = useState(0);
  const rides = Math.max(tickets, storiesHeard);
  const kept = Array.from({ length: Math.min(storiesHeard, MAX_TICKETS) }, (_, index) => {
    const number = storiesHeard - index;
    return { number, episode: storyEpisodeAt(number - 1) };
  });
  const open = kept[selected] ?? kept[0];
  return (
    <ProfileCard title="Train journeys" aside={rides > 0 ? `${rides.toLocaleString()} ${rides === 1 ? 'ride' : 'rides'}` : undefined}>
      {open ? (
        <>
          <SwipeIsland>
            <DragScrollRow className="gap-3 px-4 pb-4 pt-5">
              {kept.map(({ number, episode }, index) => (
                <button key={number} type="button" aria-pressed={open.number === number}
                  onClick={() => { hapticSelect(); setSelected(index); }}
                  className={cn(styles.ticket, 'shrink-0 select-none text-left focus-visible:outline-primary')}>
                  <span className={cn(styles.ticketSheet, 'flex h-full flex-col items-center px-3 pb-3.5 pt-3')}>
                    <span aria-hidden className={styles.train}><TrainMarker /></span>
                    <span className="mt-1 text-[11px] font-black leading-none">No. {number}</span>
                    <span aria-hidden className={styles.perforation} />
                    <span className="flex flex-1 items-center text-balance text-center text-[14px] font-black leading-[1.15] tracking-tight">
                      {episode.teaser}
                    </span>
                  </span>
                </button>
              ))}
            </DragScrollRow>
          </SwipeIsland>
          <div aria-live="polite" className="mx-4 mb-4 rounded-2xl bg-primary/[0.08] px-4 py-3">
            <p className="text-xs font-black text-[#386c34] dark:text-primary"><bdi>{frogName}</bdi> told you</p>
            <p key={open.number} className={cn(styles.tale, 'mt-1 text-pretty text-[14px] font-semibold leading-snug')}>{open.episode.story}</p>
          </div>
        </>
      ) : (
        <div className="flex items-center gap-4 p-4">
          <span aria-hidden className={cn(styles.ticketSlot, 'grid shrink-0 place-items-center')}><TrainMarker /></span>
          <p className="text-pretty text-[14px] font-semibold leading-snug">
            Finish {ADVENTURE_ENERGY_MAX} tasks in a day and <bdi>{frogName}</bdi> takes the train. Every trip is kept here.
          </p>
        </div>
      )}
    </ProfileCard>
  );
}
