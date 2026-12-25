import type { CSSProperties } from 'react';
import { Check } from 'lucide-react';
import { FlyMark } from '@/components/ui/FlyAmount';
import { PackArt } from '@/components/ui/packs/PackArt';
import type { StreakStop } from '@/lib/bonus/types';
import styles from './Bonus.module.css';

export function StreakTrail({ stops, day }: { stops: StreakStop[]; day: number }) {
  const at = stops.findIndex((stop) => stop.day === day);
  const next = stops[at + 1];
  const away = next ? next.day - day : 0;
  return (
    <div className={styles.trail}>
      <ol className={styles.stops} style={{ '--stops': stops.length, '--at': Math.max(0, at) } as CSSProperties}>
        {stops.map((stop, index) => (
          <li key={stop.day} data-state={index < at ? 'past' : index === at ? 'now' : index === at + 1 ? 'next' : 'later'}>
            <span className={styles.stop}>
              {index <= at ? (
                <Check aria-hidden className="size-6" strokeWidth={4} />
              ) : stop.gift ? (
                <PackArt tier="fancy" className="h-9" />
              ) : (
                <FlyMark size={30} />
              )}
              {index > at && stop.flies > 0 && <b>+{stop.flies}</b>}
            </span>
            <span className={styles.stopDay}>Day {stop.day}</span>
          </li>
        ))}
      </ol>
      {next && (
        <p className={styles.nextUp}>
          {away} more {away === 1 ? 'day' : 'days'} for{' '}
          <b>
            {next.flies > 0 && `${next.flies} ${next.flies === 1 ? 'fly' : 'flies'}`}
            {next.flies > 0 && next.gift && ' and '}
            {next.gift && 'a pack'}
          </b>
        </p>
      )}
    </div>
  );
}
