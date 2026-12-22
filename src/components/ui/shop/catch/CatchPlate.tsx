import Fly from '@/components/ui/fly';
import { cn } from '@/lib/utils';
import styles from './CatchPlate.module.css';

const INK = '#20282b';
const MAX_FLIES = 7;

const SEATS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-24, 0], [24, -8]],
  3: [[-36, 0], [0, -14], [36, -4]],
  4: [[-46, -8], [-15, 2], [17, -10], [47, 0]],
  5: [[-52, -12], [-27, 4], [0, -10], [27, 4], [52, -14]],
  6: [[-54, -14], [-32, 4], [-12, -14], [10, 4], [33, -12], [55, 2]],
  7: [[-57, -8], [-38, 6], [-20, -14], [0, 5], [20, -14], [38, 6], [57, -8]],
};

function Lid() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <circle cx="120" cy="27" r="13" fill="#a53fc4" stroke={INK} strokeWidth="5" />
      <path d="M113 24q2-5 7-6" fill="none" stroke="#e7b0f5" strokeWidth="4" />
      <path d="M36 140C36 74 74 41 120 41s84 33 84 99Z" fill="#d6e0e4" stroke={INK} strokeWidth="5" />
      <path d="M201 137c0-60-30-88-63-94 26 15 40 48 40 94Z" fill="#aebdc5" />
      <path d="M56 121c2-32 14-50 33-60" fill="none" stroke="#fff" strokeWidth="9" />
      <rect x="27" y="131" width="186" height="17" rx="8.5" fill="#eef3f5" stroke={INK} strokeWidth="5" />
    </g>
  );
}

function Plate() {
  return (
    <g>
      <ellipse cx="120" cy="156" rx="113" ry="19" fill="#4f8f3a" stroke={INK} strokeWidth="5" />
      <ellipse cx="120" cy="149" rx="113" ry="19" fill="#a4dc6a" stroke={INK} strokeWidth="5" />
      <path d="M120 149 48 142M120 149l70-7M120 149l-38 12M120 149l42 11" stroke="#7cbb49" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

export function CatchPlate({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 240 180" className={cn('block overflow-visible', className)}>
      <Plate />
      <Lid />
    </svg>
  );
}

export function ServedPlate({ open, flies, gone, flySize }: {
  open: boolean;
  flies: number;
  gone: boolean;
  flySize: number;
}) {
  const seats = SEATS[Math.min(MAX_FLIES, Math.max(1, flies))];
  return (
    <span aria-hidden className={styles.plate} data-open={open}>
      <svg viewBox="0 0 240 180" className={styles.layer}><Plate /></svg>
      {open && !gone && seats.map(([x, y], index) => (
        <span key={index} className={styles.seat} style={{ left: `${50 + x}%`, top: `${54 + y}%`, animationDelay: `${120 + index * 55}ms` }}>
          <span className={styles.hover} style={{ animationDelay: `${-index * 370}ms` }}>
            <Fly size={flySize} alwaysPlay interactive={false} oversample={1.5} className="block" />
          </span>
        </span>
      ))}
      <svg viewBox="0 0 240 180" className={cn(styles.layer, styles.lid)}><Lid /></svg>
    </span>
  );
}
