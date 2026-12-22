'use client';

import { useState, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import Fly from '@/components/ui/fly';
import { FlyValueBadge } from '@/components/ui/FlyValueBadge';
import { cn } from '@/lib/utils';
import styles from './FlyPad.module.css';

const LEAF =
  'M27.9 3.9C29 4.2 29.4 5.2 29 6.2L26.4 13.6C26 14.8 27.3 15.7 28.3 14.9L35.6 9C36.5 8.3 37.6 8.4 38.4 9.2A21 20.4 0 1 1 27.9 3.9Z';
const CHECK = 'M14.6 26L20.8 32L32.2 20.4';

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
  size = 48,
  value = 1,
  paused = false,
  alwaysPlay = false,
  flyRef,
  fly,
  className,
  style,
  ...rest
}: FlyPadProps) {
  const [reopened, setReopened] = useState(done);
  if (done && !reopened) setReopened(true);

  return (
    <span
      {...rest}
      data-fly-pad
      data-done={done || undefined}
      className={cn(styles.pad, className)}
      style={{ ...style, width: size, height: size }}
    >
      <span aria-hidden className={styles.ripple} />
      <svg aria-hidden viewBox="0 0 48 48" fill="none" strokeLinecap="round" strokeLinejoin="round" className={styles.art}>
        <path className={styles.lip} d={LEAF} />
        <g className={styles.top}>
          <path className={styles.leaf} d={LEAF} />
          <path className={styles.groove} d={CHECK} />
          <path className={styles.fill} d={LEAF} />
          <path className={styles.check} d={CHECK} pathLength={1} />
        </g>
      </svg>
      {!done && fly !== null && (
        <span ref={flyRef} data-fly-slot className={styles.fly}>
          <span className={cn(styles.perch, reopened && styles.returning)}>
            {fly ?? (
              <Fly
                size={Math.round(size * 0.7)}
                paused={paused}
                alwaysPlay={alwaysPlay}
                interactive={false}
              />
            )}
          </span>
        </span>
      )}
      {!done && (
        <span className={styles.value}>
          <FlyValueBadge value={value} corner="bottom" size={size < 44 ? 'sm' : 'md'} />
        </span>
      )}
    </span>
  );
}

export default FlyPad;
