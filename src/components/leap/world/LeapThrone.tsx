import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { LeapLily } from './LeapLily';
import styles from './LeapThrone.module.css';

const LAST = 4;
const FIRST_FLOWER = 2;

export const flowerSeat = (league: number) => league >= FIRST_FLOWER;

export const throneArt = (league: number) => {
  const stage = Math.min(LAST, Math.max(0, league));
  return [`/leap/throne/${stage}.webp`, ...(flowerSeat(stage) ? [`/leap/throne/${stage}-front.webp`] : [])];
};

export function LeapThrone({ league, layer, dip = false, crouch = false, locked = false, className, children }: {
  league: number;
  layer?: 'back' | 'front';
  dip?: boolean;
  crouch?: boolean;
  locked?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const stage = Math.min(LAST, Math.max(0, league));
  const flower = flowerSeat(stage);
  const art = (src: string, extra?: string) => (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img src={`/leap/throne/${src}.webp`} alt="" draggable={false} decoding="async" className={cn(styles.art, extra)} />
  );
  return (
    <span aria-hidden className={cn(styles.throne, className)} data-stage={stage} data-flower={flower || undefined}
      data-dip={dip || undefined} data-crouch={crouch || undefined} data-locked={locked || undefined}>
      {layer !== 'front' && (
        <span className={styles.back}>
          <i className={styles.halo} />
          {flower && <LeapLily wake className={styles.pad} />}
          {art(`${stage}`)}
          {!flower && <LeapLily wake className={styles.pad} />}
        </span>
      )}
      {children}
      {layer !== 'back' && flower && <span className={styles.front}>{art(`${stage}-front`)}</span>}
    </span>
  );
}

export function ThroneMark({ league, locked, className }: { league: number; locked?: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn(styles.mark, className)}>
      <LeapThrone league={league} locked={locked} />
    </span>
  );
}
