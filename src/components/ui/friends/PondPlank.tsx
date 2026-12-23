import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import styles from './PondPlank.module.css';

export function PondPlank({ small, className, children }: { small?: boolean; className?: string; children: ReactNode }) {
  return <span className={cn(styles.plank, small && styles.small, className)}>{children}</span>;
}

export function PondPost({ bottom, height }: { bottom: number; height: number }) {
  return <span aria-hidden className={styles.post} style={{ bottom, height }} />;
}
