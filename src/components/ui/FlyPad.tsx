'use client';

import { useState, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import Fly from '@/components/ui/fly';
import { FlyValueBadge } from '@/components/ui/FlyValueBadge';
import { cn } from '@/lib/utils';
import styles from './FlyPad.module.css';

const LEAF =
  'M8.7 9.5Q7.3 11.2 8.1 12.7L10.3 16.8Q10.9 18.1 9.6 18.5L5.1 19.7Q3.4 20.2 3 22.2A21.6 21.6 0 1 0 8.7 9.5Z';
const CHECK = 'M14.6 26L20.8 32L32.2 20.4';
const PAD_SIZE = 52;
const FLY = { size: 46, left: 2, top: -5 };

type FlyPadProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
  done?: boolean;
  preview?: boolean;
  size?: number;
  value?: number;
  paused?: boolean;
  alwaysPlay?: boolean;
  flyRef?: Ref<HTMLSpanElement>;
  fly?: ReactNode;
};

export function FlyPad({
  done = false,
  preview = false,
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
      data-preview={preview || undefined}
      data-solo={done || !hasFly || undefined}
      className={cn(styles.pad, className)}
      style={{ ...style, width: size, height: size }}
    >
      <span aria-hidden className={styles.ripple} />
      <svg aria-hidden viewBox="0 0 52 52" fill="none" strokeLinecap="round" strokeLinejoin="round" className={styles.art}>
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
          style={{ left: Math.round(FLY.left * scale), top: Math.round(FLY.top * scale) }}
        >
          <span aria-hidden className={styles.shadow} />
          <span className={cn(styles.perch, reopened && styles.returning)}>
            {fly ?? (
              <Fly
                size={Math.round(FLY.size * scale)}
                paused={paused}
                alwaysPlay={alwaysPlay}
                interactive={false}
                oversample={1.5}
              />
            )}
          </span>
        </span>
      )}
      <svg aria-hidden viewBox="0 0 52 52" fill="none" strokeLinecap="round" strokeLinejoin="round" className={cn(styles.art, styles.front)}>
        <circle className={styles.badge} cx="45.2" cy="44.4" r="8.2" />
        <path className={styles.check} d={CHECK} />
      </svg>
      {!done && (
        <span className={styles.value}>
          <FlyValueBadge value={value} side="left" size={size < 48 ? 'sm' : 'md'} />
        </span>
      )}
    </span>
  );
}

export default FlyPad;
