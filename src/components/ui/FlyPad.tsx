'use client';

import { useId, useState, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import Fly from '@/components/ui/fly';
import { FlyValueBadge } from '@/components/ui/FlyValueBadge';
import { Candy } from '@/components/ui/candy/Candy';
import { useCandyTime } from '@/lib/bonus/candy';
import { candyColor } from '@/lib/bonus/candyColor';
import { cn } from '@/lib/utils';
import styles from './FlyPad.module.css';

const DISC = { cx: 28, cy: 26.4, r: 24.6 };
const BASE = 'M0 40.8Q28 32.4 56 40.8V104H0Z';
const CHECK = 'M14.6 26L20.8 32L32.2 20.4';
const PAD_SIZE = 56;
const FLY = { size: 42, left: 8, top: -3 };
const FLY_ALONE = { size: 46, left: 6, top: -3 };

type FlyPadProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
  done?: boolean;
  preview?: boolean;
  size?: number;
  value?: number;
  paused?: boolean;
  alwaysPlay?: boolean;
  flyRef?: Ref<HTMLSpanElement>;
  fly?: ReactNode;
  taskId?: string;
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
  taskId,
  className,
  style,
  ...rest
}: FlyPadProps) {
  const scale = size / PAD_SIZE;
  const hasFly = fly !== null;
  const candyTime = useCandyTime();
  const spot = preview ? FLY_ALONE : FLY;
  const clipId = `fly-pad-${useId().replace(/[^\w-]/g, '')}`;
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
      <svg aria-hidden viewBox="0 0 56 56" fill="none" strokeLinecap="round" strokeLinejoin="round" className={styles.art}>
        <defs>
          <clipPath id={clipId}>
            <circle {...DISC} />
          </clipPath>
        </defs>
        <circle className={styles.lip} {...DISC} />
        <g className={styles.top}>
          <circle className={styles.face} {...DISC} />
          <g clipPath={`url(#${clipId})`}>
            <path className={styles.base} d={BASE} />
          </g>
          <circle className={styles.ring} {...DISC} />
        </g>
      </svg>
      {!done && hasFly && (
        <span
          ref={flyRef}
          data-fly-slot
          className={styles.fly}
          style={{ left: Math.round(spot.left * scale), top: Math.round(spot.top * scale) }}
        >
          <span className={cn(styles.perch, reopened && styles.returning)}>
            {fly ?? (candyTime ? (
              <Candy index={candyColor(taskId ?? clipId)} size={Math.round(spot.size * scale)} />
            ) : (
              <Fly
                size={Math.round(spot.size * scale)}
                paused={paused}
                alwaysPlay={alwaysPlay}
                interactive={false}
                oversample={1.5}
              />
            ))}
          </span>
        </span>
      )}
      <svg aria-hidden viewBox="0 0 56 56" fill="none" strokeLinecap="round" strokeLinejoin="round" className={cn(styles.art, styles.front)}>
        <path className={styles.check} d={CHECK} />
      </svg>
      {!done && (
        <span className={styles.value}>
          <FlyValueBadge value={candyTime ? 1 : value} side="left" size={size < 48 ? 'sm' : 'md'} />
        </span>
      )}
    </span>
  );
}

export default FlyPad;
