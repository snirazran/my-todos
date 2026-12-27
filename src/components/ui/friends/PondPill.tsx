import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import styles from './PondPill.module.css';

export function PondPill({ gold, count, children }: { gold?: boolean; count?: ReactNode; children: ReactNode }) {
  return (
    <span className={cn(styles.pill, gold && styles.gold)}>
      <span dir="auto" className="min-w-0 truncate leading-tight">{children}</span>
      {count && <span className={styles.count}>{count}</span>}
    </span>
  );
}
