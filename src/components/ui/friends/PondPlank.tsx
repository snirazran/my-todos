import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import styles from './PondPlank.module.css';

export function PondPlank({ small, gold, className, children }: { small?: boolean; gold?: boolean; className?: string; children: ReactNode }) {
  return <span className={cn(styles.plank, small && styles.small, gold && styles.gold, className)}>{children}</span>;
}

export function PondPost({ bottom, height }: { bottom: number; height: number }) {
  return <span aria-hidden className={styles.post} style={{ bottom, height }} />;
}
