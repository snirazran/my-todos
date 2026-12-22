'use client';

import { useState, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import Fly from '@/components/ui/fly';
import { FlyValueBadge } from '@/components/ui/FlyValueBadge';
import { cn } from '@/lib/utils';
import styles from './FlyPad.module.css';

const LEAF =
  'M20.1 3.9C19 4.2 18.6 5.2 19 6.2L21.6 13.6C22 14.8 20.7 15.7 19.7 14.9L12.4 9C11.5 8.3 10.4 8.4 9.6 9.2A21 20.4 0 1 0 20.1 3.9Z';
const CHECK = 'M14.6 26L20.8 32L32.2 20.4';
const PAD_SIZE = 48;
const FLY = { size: 44, left: 1.5, top: 0 };

type FlyPadProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
  done?: boolean;
  size?: number;
  value?: number;
  paused?: boolean;
  alwaysPlay?: boolean;
  flyRef?: Ref<HTMLSpanElement>;
  fly?: ReactNode;
};

export function FlyPad({
  done = false,
  size = PAD_SIZE,
  value = 1,
  paused = false,
  alwaysPlay = false,
  flyRef,
  fly,
  className,
  style,
  ...rest
}: FlyPadProps) {
  const scale = size / PAD_SIZE;
  const hasFly = fly !== null;
  const [reopened, setReopened] = useState(done);
  if (done && !reopened) setReopened(true);

  return (
    <span
      {...rest}
      data-fly-pad
      data-done={done || undefined}
      data-solo={done || !hasFly || undefined}
      className={cn(styles.pad, className)}
      style={{ ...style, width: size, height: size }}
    >
      <span aria-hidden className={styles.ripple} />
      <svg aria-hidden viewBox="0 0 48 48" fill="none" strokeLinecap="round" strokeLinejoin="round" className={styles.art}>
        <path className={styles.lip} d={LEAF} />
        <g className={styles.top}>
          <path className={styles.leaf} d={LEAF} />
          <path className={styles.fill} d={LEAF} />
        </g>
      </svg>
      {!done && hasFly && (
        <span
          ref={flyRef}
          data-fly-slot
          className={styles.fly}
          style={{ left: FLY.left * scale, top: FLY.top * scale }}
        >
          <span aria-hidden className={styles.shadow} />
          <span className={cn(styles.perch, reopened && styles.returning)}>
            {fly ?? (
              <Fly
                size={Math.round(FLY.size * scale)}
                paused={paused}
                alwaysPlay={alwaysPlay}
                interactive={false}
              />
            )}
          </span>
        </span>
      )}
      <svg aria-hidden viewBox="0 0 48 48" fill="none" strokeLinecap="round" strokeLinejoin="round" className={cn(styles.art, styles.front)}>
        <circle className={styles.badge} cx="41" cy="40.4" r="8.7" />
        <path className={styles.check} d={CHECK} />
      </svg>
      {!done && (
        <span className={styles.value}>
          <FlyValueBadge value={value} side="left" size={size < 44 ? 'sm' : 'md'} />
        </span>
      )}
    </span>
  );
}

export default FlyPad;
