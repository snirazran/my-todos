'use client';

import { useEffect, useRef, useState } from 'react';
import { hapticTick } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import styles from './QuestPage.module.css';

export function QuestMeter({ progress, target, unit, tone = 'leaf', className }: {
  progress: number;
  target: number;
  unit?: string;
  tone?: 'leaf' | 'deep';
  className?: string;
}) {
  const total = Math.max(1, target);
  const have = Math.min(Math.max(0, progress), total);
  const [shown, setShown] = useState(0);
  const previous = useRef(have);

  useEffect(() => {
    if (have > previous.current) hapticTick();
    previous.current = have;
    const frame = requestAnimationFrame(() => setShown(have));
    return () => cancelAnimationFrame(frame);
  }, [have]);

  const deep = tone === 'deep';
  const percent = (shown / total) * 100;
  const label = `${have} / ${total}${unit ? ` ${unit}` : ''}`;
  const text = 'absolute inset-0 grid place-items-center whitespace-nowrap text-[13px] font-black leading-none tabular-nums';
  return (
    <span
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={have}
      aria-valuetext={label}
      className={cn('relative h-6 min-w-0 flex-1 rounded-full', deep ? styles.deepTrack : styles.track, className)}
    >
      <span aria-hidden className="absolute inset-[3px] overflow-hidden rounded-full">
        <span
          className={cn('absolute inset-0 rounded-full motion-safe:transition-transform duration-700 ease-out',
            deep ? styles.goldFill : styles.fill)}
          style={{ transform: `translate3d(calc(-100% + max(24px, ${percent}%)), 0, 0)` }}
        />
      </span>
      <span aria-hidden className={cn(text, deep ? 'text-white' : 'text-[#2b4a22] dark:text-white')}>{label}</span>
      {deep && (
        <span aria-hidden className={cn(text, 'text-[#5b3200] motion-safe:transition-[clip-path] duration-700 ease-out')}
          style={{ clipPath: `inset(0 calc(97% - ${percent * 0.94}%) 0 0)` }}>
          {label}
        </span>
      )}
    </span>
  );
}
