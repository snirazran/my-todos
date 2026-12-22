import { motion, useReducedMotion } from 'framer-motion';
import { Heart, Sparkle } from 'lucide-react';
import { cn } from '@/lib/utils';

export const POP = { type: 'spring', duration: 0.5, bounce: 0.45 } as const;

export const canCue = () => navigator.userActivation?.hasBeenActive ?? true;

export const rowExit = (reduce: boolean | null, gap = 0) => reduce
  ? { opacity: 0 }
  : { opacity: 0, x: 32, height: 0, marginBottom: -gap, transition: { duration: 0.3, ease: [0.32, 0.72, 0, 1] as const, opacity: { duration: 0.16 } } };

const COLORS = ['#f16988', '#ffa637', '#7bbf68', '#ffbc41', '#9882da', '#5bb8e8'];
const PIECES = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2 + (i % 2 ? 0.16 : -0.1);
  const reach = 84 + ((i * 37) % 52);
  return {
    x: Math.cos(angle) * reach * 1.25,
    y: Math.sin(angle) * reach * 0.86,
    size: 9 + ((i * 5) % 11),
    delay: ((i * 7) % 4) * 0.018,
    color: COLORS[i % COLORS.length],
  };
});
const RISING = [
  { x: -34, size: 15, delay: 0 }, { x: 30, size: 19, delay: 0.09 }, { x: -8, size: 24, delay: 0.17 },
  { x: 52, size: 13, delay: 0.24 }, { x: -58, size: 18, delay: 0.3 }, { x: 14, size: 14, delay: 0.38 },
];

export function Burst({ hearts = false }: { hearts?: boolean }) {
  if (useReducedMotion()) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 z-20 grid place-items-center">
      <motion.span
        className="absolute size-24 rounded-full border-[6px] border-amber-300"
        initial={{ scale: 0.4, opacity: 0.9 }}
        animate={{ scale: 2.1, opacity: 0, borderWidth: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      />
      {PIECES.map(({ x, y, size, delay, color }, i) => {
        const Shape = hearts || i % 3 === 0 ? Heart : Sparkle;
        return (
          <motion.span
            key={i}
            className="absolute"
            initial={{ x: 0, y: 0, scale: 0.2, opacity: 0 }}
            animate={{
              x: [0, x * 0.86, x], y: [0, y, y + 34], rotate: x * 1.4,
              scale: [0.2, 1.15, 0.5], opacity: [1, 1, 0],
            }}
            transition={{ duration: 0.95, delay, times: [0, 0.42, 1], ease: ['easeOut', 'easeIn'] }}
          >
            {i % 4 === 3
              ? <span className="block size-2.5 rounded-full" style={{ background: color }} />
              : <Shape size={size} color={color} fill={color} />}
          </motion.span>
        );
      })}
    </span>
  );
}

export function RisingHearts() {
  if (useReducedMotion()) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
      {RISING.map(({ x, size, delay }) => (
        <motion.span
          key={x}
          className="absolute"
          initial={{ x: x * 0.3, y: 12, scale: 0.3, opacity: 0 }}
          animate={{ x: [x * 0.3, x, x * 0.8], y: [12, -46, -104], scale: [0.3, 1.1, 0.8], opacity: [0, 1, 0] }}
          transition={{ duration: 1.25, delay, times: [0, 0.4, 1], ease: 'easeOut' }}
        >
          <Heart size={size} strokeWidth={2} className="fill-[#ff8187] text-white" />
        </motion.span>
      ))}
    </span>
  );
}

export function Sunburst({ className }: { className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      aria-hidden
      className={cn('pointer-events-none absolute -z-10 size-72', className)}
      initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.3 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: reduce ? 0.2 : 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      <motion.svg
        viewBox="-100 -100 200 200"
        className="size-full fill-amber-300/40 [mask-image:radial-gradient(circle,black_30%,transparent_70%)] dark:fill-amber-200/20"
        animate={reduce ? undefined : { rotate: 360 }}
        transition={{ duration: 32, ease: 'linear', repeat: Infinity }}
      >
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M0 0L-12-100H12Z" transform={`rotate(${i * 30})`} />
        ))}
      </motion.svg>
    </motion.span>
  );
}
