'use client';

import { useRef, useState, useLayoutEffect, type ComponentProps } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';
import Fly from './fly';
import { FocusScene } from './FocusScene';
import styles from './FrogodoroSheet.module.css';

// Shared visuals only. The signed-out preview never starts a real session.
export const CTA_BASE =
  'relative flex h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-[17px] font-black motion-safe:transition-[transform,box-shadow,background-color,opacity] duration-100 disabled:opacity-60';
export const CTA_FOCUS =
  'bg-[var(--pond-accent)] text-[color:var(--pond-accent-ink)] shadow-[0_5px_0_var(--pond-accent-shadow)] hover:bg-[var(--pond-accent-hover)] active:translate-y-[5px] active:shadow-none';
export const CTA_QUIET =
  'bg-[var(--pond-well)] text-[color:var(--pond-ink)] shadow-[0_4px_0_var(--pond-track)] ring-1 ring-inset ring-[var(--pond-line)] active:translate-y-1 active:shadow-none';

export function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

// Fixed columns keep proportional digits stationary. SVG rounds the joins
// in the outline, including the sharp corners on Poppins' 2 and 5.
export function ClockFace({ seconds }: { seconds: number }) {
  return (
    <span aria-hidden className={styles.digits} data-long={seconds >= 6000}>
      {formatTime(seconds).split('').map((digit, index) => (
        <svg key={index} width={digit === ':' ? '0.365em' : '0.69em'} height="1.1em" focusable="false">
          <text x="50%" y="0.92em" textAnchor="middle">{digit}</text>
        </svg>
      ))}
    </span>
  );
}

export function FocusIsland(props: ComponentProps<typeof FocusScene>) {
  // Match the Rive artboard to the leaf without scaling its hit targets or
  // the viewport coordinates used by the tongue animation.
  const island = useRef<HTMLDivElement>(null);
  const [frogWidth, setFrogWidth] = useState(236);
  useLayoutEffect(() => {
    const element = island.current;
    if (!element) return;
    const update = () => setFrogWidth(Math.round(element.clientWidth * 0.66));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={styles.island} ref={island}>
      <div className={styles.frog}>
        <FocusScene
          {...props}
          frogWidth={frogWidth}
          arrive="hop"
          flyBandClassName={styles.swarm}
          flySize={Math.max(38, Math.round(frogWidth * 0.21))}
          driftScale={frogWidth / 480}
        />
      </div>
    </div>
  );
}

export function FocusTrack({ percent, markList, reached, onBreak, animate }: {
  percent: number;
  markList: number[];
  reached: number;
  onBreak: boolean;
  animate: boolean;
}) {
  return (
    <div className="relative mx-auto h-8 w-full" aria-hidden>
      <div className="absolute inset-x-3.5 top-1/2 h-2.5 -translate-y-1/2 overflow-hidden rounded-full bg-[var(--pond-track)]">
        <div
          className={`h-full origin-left rounded-full shadow-[inset_0_3px_0_rgba(255,255,255,0.25)] ${
            onBreak ? 'bg-sky-500 dark:bg-sky-300' : 'bg-primary'
          } ${animate ? 'motion-safe:transition-transform duration-1000 ease-linear' : ''}`}
          style={{ transform: `scaleX(${percent})` }}
        />
      </div>
      {markList.map((mark, index) => {
        const done = index < reached;
        return (
          <span
            key={`${index}-${mark}`}
            className="absolute top-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[var(--pond-surface-top)]"
            style={{ left: `calc(14px + (100% - 28px) * ${mark})` }}
          >
            <span
              className={`grid size-7 place-items-center rounded-full ring-1 transition-colors duration-300 ${
                done
                  ? 'bg-primary text-primary-foreground ring-primary'
                  : 'bg-card ring-primary/25 dark:bg-[#d8e9d3] dark:ring-input'
              }`}
            >
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  key={done ? 'done' : 'todo'}
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ type: 'spring', duration: 0.35, bounce: 0.3 }}
                  className="grid place-items-center"
                >
                  {done ? (
                    <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
                  ) : (
                    <Fly size={28} y={-3} interactive={false} paused />
                  )}
                </motion.span>
              </AnimatePresence>
            </span>
          </span>
        );
      })}
    </div>
  );
}
