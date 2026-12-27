'use client';

import { useEffect, useId, useReducer } from 'react';
import { cn } from '@/lib/utils';
import type { FriendSummary } from '@/lib/friends/indices';
import styles from './FocusBubble.module.css';

export const FOCUS_BOB = styles.bob;

export function useFocusLeft(friend: Pick<FriendSummary, 'focusing' | 'focusEndsAt'>) {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const live = !!friend.focusing;
  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, [live]);
  if (!live) return { focusing: false, label: null, short: null };
  if (!friend.focusEndsAt) return { focusing: true, label: 'Focusing', short: null };
  const left = Date.parse(friend.focusEndsAt) - Date.now();
  if (left <= 0) return { focusing: false, label: null, short: null };
  const minutes = Math.ceil(left / 60_000);
  return { focusing: true, label: `${minutes} min left`, short: `${minutes}m` };
}

export function FocusBubble({ width, fit = 0.53, className }: { width: number; fit?: number; className?: string }) {
  const id = useId();
  const h = width * 1.125;
  const r = width * fit;
  const cx = width / 2;
  const cy = h * (fit < 0.5 ? 0.61 : 0.57);
  const line = Math.max(1.8, width / 62);
  return (
    <svg aria-hidden width={width} height={h} className={cn('pointer-events-none absolute inset-0 z-[5] overflow-visible', className)} strokeLinecap="round" fill="none">
      <defs>
        <clipPath id={`${id}w`}><path d={`M${cx - r * 1.2} ${h * 0.9}Q${cx - r / 2} ${h * 0.9 + 1.5} ${cx} ${h * 0.9}T${cx + r * 1.2} ${h * 0.9}V${h * 2}H${cx - r * 1.2}Z`} /></clipPath>
        <radialGradient id={`${id}g`} cx=".4" cy=".3"><stop offset=".45" stopColor="#e9fffb" stopOpacity=".1" /><stop offset="1" stopColor="#baf6ee" stopOpacity=".46" /></radialGradient>
      </defs>
      {['', styles.late].map((late) => (
        <ellipse key={late} className={cn(styles.ripple, late)} cx={cx} cy={h * 0.93} rx={r} ry={r * 0.22} stroke="#d5fff5" strokeWidth={line * 0.8} strokeDasharray={`${r * 0.9} ${r * 0.35}`} />
      ))}
      <circle cx={cx} cy={cy} r={r} fill={`url(#${id}g)`} stroke="#effffb" strokeWidth={line} />
      <circle cx={cx} cy={cy} r={r} fill="#2f8f95" fillOpacity=".5" clipPath={`url(#${id}w)`} />
      <path d={`M${cx - r * 0.8} ${cy - r * 0.34}A${r * 0.87} ${r * 0.87} 0 0 1 ${cx - r * 0.42} ${cy - r * 0.76}`} stroke="#fff" strokeWidth={line * 2.4} />
      <circle cx={cx - r * 0.86} cy={cy - r * 0.1} r={line * 1.1} fill="#fff" />
      {['', styles.late, styles.later].map((late, i) => (
        <g key={i} transform={`translate(${cx + r * (0.72 + 0.16 * i)} ${cy + r * 0.3})`}>
          <g className={cn(styles.drop, late)}>
            <circle r={(1.6 + i * 0.7) * (width / 90)} fill="#eafffb" fillOpacity=".45" stroke="#fff" strokeWidth={line * 0.6} />
          </g>
        </g>
      ))}
    </svg>
  );
}
