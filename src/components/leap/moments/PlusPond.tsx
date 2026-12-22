import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import styles from './PlusPond.module.css';

function Cloud({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 110 40" className={cn(styles.cloud, className)}>
      <path d="M4 36q7-13 24-10a25 25 0 0 1 46 5q14-5 30 7H4Z" />
    </svg>
  );
}

function Reeds({ right = false }: { right?: boolean }) {
  return (
    <svg viewBox="0 0 96 170" className={cn(styles.reeds, right && styles.reedsRight)}>
      <g className={styles.sway}>
        <path d="M4 168Q6 72 46 38Q22 88 22 128Q36 98 70 94Q36 118 24 168Z" />
        <path d="M0 168V28Q18 82 12 168Z" />
        <path className={styles.stem} d="M14 166Q34 84 30 34M24 166Q48 112 56 70" />
        <path className={styles.seed} d="M30 40L28 14M55 74l6-22" />
      </g>
      <ellipse className={styles.reedWake} cx="26" cy="165" rx="44" ry="5" />
    </svg>
  );
}

export function PlusPond({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <div className={cn(styles.world, className)}>
      <div aria-hidden className={styles.scenery}>
        <div className={styles.heavens}>
          <span className={styles.sun} />
          <Cloud className={styles.cloudLeft} />
          <Cloud className={styles.cloudRight} />
        </div>
        <svg className={styles.hills} viewBox="0 0 440 100" preserveAspectRatio="none">
          <path className={styles.far} d="M0 32Q78 15 139 58T270 66Q366 8 440 32V100H0Z" />
          <path className={styles.near} d="M0 54C93 42 126 98 262 76S370 46 440 56V100H0Z" />
        </svg>
        <div className={styles.lake}>
          <span className={styles.depth} />
          <span className={styles.sheen} />
          <svg className={styles.glints} viewBox="0 0 440 300">
            <g><path d="M42 26h50m-25 12h18m246-18h41m-15 11h28" /></g>
            <g><path d="M9 104h44m324 16h39m-86 26h32M55 162h39" /></g>
            <g><path d="M24 226h32m330-12h30M120 262h26m150 8h34" /></g>
          </svg>
        </div>
        <Reeds /><Reeds right />
      </div>
      {children}
    </div>
  );
}
