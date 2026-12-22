'use client';

import { useState, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import Fly from '@/components/ui/fly';
import { FlyValueBadge } from '@/components/ui/FlyValueBadge';
import { cn } from '@/lib/utils';
import styles from './FlyPad.module.css';

const LEAF =
  'M29.5 3.7C46 2.8 63.6 10 63.6 23.6C63.6 36 50 43.8 33 43.8C16 43.8 2.4 36 2.4 23.6C2.4 14.4 8.6 8.4 16.2 5.8C17.3 5.4 18.4 5.9 18.8 7L20.8 12.6C21.3 13.9 23.1 13.6 23.2 12.2L23.5 5.7C23.5 4.7 24.2 4 25.2 3.9C26.6 3.8 28 3.7 29.5 3.7Z';
const CHECK = 'M9.8 26.4L15 31.4L24.4 21.4';
const HEIGHT = 48;
const WIDTH = 66;
const FLY = { size: 44, left: 23.5, top: -3 };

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
  size = HEIGHT,
  value = 1,
  paused = false,
  alwaysPlay = false,
  flyRef,
  fly,
  className,
  style,
  ...rest
}: FlyPadProps) {
  const scale = size / HEIGHT;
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
      style={{ ...style, width: WIDTH * scale, height: size }}
    >
      <span aria-hidden className={styles.ripple} />
      <svg aria-hidden viewBox={`0 0 ${WIDTH} ${HEIGHT}`} fill="none" strokeLinecap="round" strokeLinejoin="round" className={styles.art}>
        <path className={styles.lip} d={LEAF} />
        <g className={styles.top}>
          <path className={styles.leaf} d={LEAF} />
          <path className={cn(styles.mark, styles.groove)} d={CHECK} />
          <path className={styles.fill} d={LEAF} />
          <g className={styles.mark}>
            <path className={styles.check} d={CHECK} pathLength={1} />
          </g>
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
      {!done && (
        <span className={styles.value}>
          <FlyValueBadge value={value} corner="bottom" size={size < 44 ? 'sm' : 'md'} />
        </span>
      )}
    </span>
  );
}

export default FlyPad;
