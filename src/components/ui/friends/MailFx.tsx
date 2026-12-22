import { motion, useReducedMotion } from 'framer-motion';
import { Heart, Sparkle } from 'lucide-react';
import { cn } from '@/lib/utils';
import styles from './Moment.module.css';

export const POP = { type: 'spring', duration: 0.5, bounce: 0.45 } as const;

export const canCue = () => navigator.userActivation?.hasBeenActive ?? true;

export const rowExit = (reduce: boolean | null, gap = 0) => reduce
  ? { opacity: 0 }
  : { opacity: 0, x: 32, height: 0, marginBottom: -gap, transition: { duration: 0.3, ease: [0.32, 0.72, 0, 1] as const, opacity: { duration: 0.16 } } };

const COLORS = ['#f16988', '#ffa637', '#7bbf68', '#ffbc41', '#9882da', '#5bb8e8'];
const PIECES = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2 + (i % 2 ? 0.16 : -0.1);
  const reach = 120 + ((i * 37) % 62);
  return {
    x: Math.cos(angle) * reach * 1.25,
    y: Math.sin(angle) * reach * 0.86,
    size: 13 + ((i * 5) % 13),
    delay: ((i * 7) % 4) * 0.018,
    color: COLORS[i % COLORS.length],
  };
});

export function Burst() {
  if (useReducedMotion()) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 z-20 grid place-items-center">
      {PIECES.map(({ x, y, size, delay, color }, i) => {
        const Shape = i % 3 === 0 ? Heart : Sparkle;
        return (
          <motion.span
            key={i}
            className="absolute"
            initial={{ x: 0, y: 0, scale: 0.2, opacity: 0 }}
            animate={{
              x: [0, x * 0.86, x], y: [0, y, y + 34], rotate: x * 1.4,
              scale: [0.2, 1.15, 0.5], opacity: [1, 1, 0],
            }}
            transition={{ duration: 1.05, delay, times: [0, 0.42, 1], ease: ['easeOut', 'easeIn'] }}
          >
            {i % 4 === 3
              ? <span className="block size-3 rounded-full" style={{ background: color }} />
              : <Shape size={size} color={color} fill={color} />}
          </motion.span>
        );
      })}
    </span>
  );
}

export function Glow() {
  return (
    <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -z-10 size-[calc(var(--u)*2.2)] -translate-x-1/2 -translate-y-1/2">
      <span className={cn(styles.pop, 'absolute inset-0 grid place-items-center')}>
        <svg viewBox="-100 -100 200 200"
          className="absolute size-full animate-[spin_40s_linear_infinite] fill-[#fff3b8]/35 [mask-image:radial-gradient(circle,black_18%,transparent_68%)] motion-reduce:animate-none">
          {Array.from({ length: 12 }, (_, i) => <path key={i} d="M0 0L-13-100H13Z" transform={`rotate(${i * 30})`} />)}
        </svg>
        <span className="absolute size-3/5 rounded-full bg-[radial-gradient(circle,rgba(255,248,205,.75)_0%,rgba(255,240,170,.35)_45%,transparent_70%)]" />
      </span>
    </span>
  );
}
