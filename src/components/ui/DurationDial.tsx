'use client';

import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { WheelPicker } from '@/components/ui/WheelPicker';
import { MAX_DURATION_MINUTES } from '@/lib/frogodoroStore';
import styles from './FrogodoroSheet.module.css';

const MINUTES = Array.from({ length: MAX_DURATION_MINUTES }, (_, i) => i + 1);

interface DurationProps {
  minutes: number;
  onChange: (minutes: number) => void;
}

export function DurationWheel({
  minutes,
  onChange,
  onDone,
}: DurationProps & { onDone: () => void }) {
  const wheel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    wheel.current?.querySelector<HTMLElement>('[role="slider"]')?.focus({ preventScroll: true });
  }, []);

  return (
    <div
      ref={wheel}
      className={styles.wheel}
      onKeyDown={(event) => {
        if (event.key === 'Escape' || event.key === 'Enter') {
          event.preventDefault();
          event.stopPropagation();
          onDone();
        }
      }}
    >
      <div className="relative">
        <span aria-hidden className="absolute inset-x-0 top-1/2 h-9 -translate-y-1/2 rounded-xl bg-primary/15" />
        <WheelPicker
          values={MINUTES}
          value={Math.max(1, Math.round(minutes))}
          onChange={onChange}
          label="Focus length in minutes"
          visibleItems={3}
          itemHeight={32}
          loop={false}
          className="w-[136px] rounded-xl"
          selectedClassName="text-[25px] font-black text-foreground"
          itemClassName="text-lg font-bold text-muted-foreground"
        />
        <span aria-hidden className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs font-bold text-primary">
          min
        </span>
      </div>
      <button type="button" aria-label="Set duration" className={styles.accept} onClick={onDone}>
        <Check size={22} strokeWidth={3} />
      </button>
    </div>
  );
}
