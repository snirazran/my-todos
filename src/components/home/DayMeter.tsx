import type { CSSProperties } from 'react';
import { PondLotus } from '@/components/ui/PondLotus';
import styles from './DayMeter.module.css';

export function DayMeter({ done, total }: { done: number; total: number }) {
  const progress = total > 0 ? Math.max(0, Math.min(1, done / total)) : 0;
  const bloom = progress === 1 ? 1 : progress * 0.8;
  return (
    <span aria-hidden className="relative flex h-6 w-full items-center pr-6">
      <span className="relative h-2.5 w-full overflow-hidden rounded-full bg-primary/15 shadow-[inset_0_1px_2px_#183f2429]">
        <span
          className="absolute inset-0 rounded-full bg-gradient-to-b from-[#82cf56] to-[#419146] motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out"
          style={{ transform: `translateX(${(progress - 1) * 100}%)` }}
        />
      </span>
      <svg
        viewBox="-58 -64 116 88"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="absolute -top-2 right-0 h-[33px] w-[43.5px] overflow-visible"
      >
        <path className={styles.pad} d="M-6 18C-66 17-62-9-2-8C62-9 64 17 8 18L1 11Z" />
        <g className={styles.flower} style={{ '--day': bloom } as CSSProperties}>
          <PondLotus open={bloom} />
        </g>
      </svg>
    </span>
  );
}
