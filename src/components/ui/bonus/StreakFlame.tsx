import { cn } from '@/lib/utils';
import styles from './Bonus.module.css';

const FLAME =
  'M12.6 1.8c.5 2.8 2.3 4.6 4 6.4 1.8 1.9 3.2 4 3.2 6.8A7.8 7.8 0 0 1 12 22.8 7.8 7.8 0 0 1 4.2 15c0-2.6 1.1-4.7 2.9-6.3.3 1.8 1.2 3 2.5 3.7-.5-3.9.8-8 3-10.6Z';

export function StreakFlame({ days, className }: { days: number; className?: string }) {
  return (
    <span className={cn(styles.flame, className)}>
      <svg aria-hidden viewBox="2.6 .2 18.8 24" className={styles.flameArt} strokeLinejoin="round">
        <path d={FLAME} fill="#ff8a1f" stroke="#6b2708" strokeWidth="1.5" />
        <g className={styles.flameCore}>
          <path d={FLAME} transform="translate(3.1 6.1) scale(.74)" fill="#ffd23f" />
        </g>
        <path d="M6.3 14.4c.1-1.6.6-2.9 1.4-4" fill="none" stroke="#ffc48a" strokeWidth="1" strokeLinecap="round" />
      </svg>
      <span className={styles.flameNumber} data-long={days > 99 || undefined}>
        <span key={days} className={styles.flameDigits}>{days}</span>
      </span>
    </span>
  );
}
