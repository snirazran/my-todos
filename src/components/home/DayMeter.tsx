import type { CSSProperties } from 'react';
import { PondLotus } from '@/components/ui/PondLotus';
import styles from './DayMeter.module.css';

export function DayMeter({ done, total }: { done: number; total: number }) {
  const progress = total > 0 ? Math.max(0, Math.min(1, done / total)) : 0;
  const bloom = progress === 1 ? 1 : progress * 0.8;
  return (
    <span aria-hidden data-full={progress === 1 || undefined} className={styles.meter} style={{ '--progress': progress, '--bloom': bloom } as CSSProperties}>
      <span className="relative h-2.5 w-full overflow-hidden rounded-full bg-primary/15 shadow-[inset_0_1px_2px_#183f2429]">
        <span className={`${styles.stem} absolute inset-0 rounded-full bg-gradient-to-b from-[#82cf56] to-[#419146]`} />
      </span>
      <span className={styles.rail}>
        <span className={styles.tip}>
          <svg viewBox="-52 -62 104 68" strokeLinecap="round" strokeLinejoin="round" className={styles.flower}>
            <PondLotus open={bloom} />
          </svg>
        </span>
      </span>
    </span>
  );
}
