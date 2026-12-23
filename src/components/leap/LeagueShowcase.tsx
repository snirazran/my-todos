'use client';

import { useRef, useState, type ReactNode } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { ChevronDown, ChevronLeft, ChevronRight, LockKeyhole } from 'lucide-react';
import type { LeapView } from '@/lib/leap/types';
import { cn } from '@/lib/utils';
import { playTick } from '@/lib/catchSounds';
import { leagueLocked, leagueName, leagueProgress, leagueTitle, nextLeagueName } from './leapCopy';
import { GiftImage, MomentFrog } from './moments/pieces';
import { LeapLock } from './world/LeapLock';
import { LeapThrone } from './world/LeapThrone';
import styles from './LeagueShowcase.module.css';

function LockedLine({ children }: { children: ReactNode }) {
  return (
    <span className="mt-0.5 inline-flex min-h-8 items-center gap-1.5 rounded-full bg-black/35 pl-2.5 pr-3.5 text-[15px] font-bold narrow:text-[14px]">
      <LockKeyhole aria-hidden className="size-4 shrink-0 text-[#ffd75e]" strokeWidth={2.75} />
      {children}
    </span>
  );
}

export function LeagueLine({ view, league }: { view: LeapView; league: number }) {
  const next = nextLeagueName(view);
  const { earned, required, promotes } = leagueProgress(view);
  if (league < view.league) return 'You already passed this league';
  if (league > view.league + 1) return <LockedLine>Reach {leagueName(view, league - 1)} first</LockedLine>;
  if (league > view.league) {
    const left = Math.max(1, required - earned);
    return promotes ? 'You move here next week' : <LockedLine>{left} more weekly {left === 1 ? 'goal' : 'goals'} to unlock</LockedLine>;
  }
  if (!next || !required) return 'You’re in the top league';
  if (promotes) return `You move up to ${next} next week`;
  return (
    <span className="inline-flex items-center gap-2">
      {required <= 6 && (
        <span aria-hidden className="flex gap-1">
          {Array.from({ length: required }, (_, i) => (
            <i key={i} className={cn('size-2.5 rounded-full', i < earned ? 'bg-[#ffd75e]' : 'bg-white/35')} />
          ))}
        </span>
      )}
      {earned} of {required} {required === 1 ? 'goal' : 'goals'} to {next}
    </span>
  );
}

export function LeagueShowcase({ view, onOpen, onBrowse, expanded }: {
  view: LeapView;
  onOpen: (index: number) => void;
  onBrowse: (index: number) => void;
  expanded: boolean;
}) {
  const [index, setIndex] = useState(view.league);
  const reduce = useReducedMotion();
  const position = useMotionValue(view.league);
  const transform = useTransform(position, (value) => `translate3d(${-100 * value}%,0,0)`);
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    id: number; width: number; origin: number; x: number; y: number;
    lastX: number; lastTime: number; speed: number; moved: boolean;
  } | null>(null);
  const clamp = (i: number) => Math.max(0, Math.min(i, view.leagues.length - 1));

  const goTo = (target: number, speed = 0) => {
    const next = clamp(target);
    const remaining = next - position.get();
    if (next !== index) {
      onBrowse(next);
      playTick();
    }
    setIndex(next);
    position.stop();
    if (reduce || Math.abs(remaining) < 0.002) {
      position.jump(next);
      return;
    }
    // Ease into motion after a pause. Carry a flick forward only if it points
    // toward the destination, without overshooting or bouncing at the end.
    const duration = 0.22 + 0.24 * Math.sqrt(Math.min(1, Math.abs(remaining)));
    const slope = Math.max(0, Math.min(2.5, speed * duration / remaining));
    animate(position, next, { duration, ease: [0.28, 0.28 * slope, 0.27, 1] });
  };

  const release = (event: React.PointerEvent<HTMLDivElement>) => {
    const gesture = drag.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    drag.current = null;
    if (!gesture.moved) return;
    const speed = event.timeStamp - gesture.lastTime < 80 ? gesture.speed : 0;
    const distance = position.get() - index;
    const projection = distance + Math.max(-0.22, Math.min(0.22, speed * 0.1));
    const step = Math.abs(projection) > 0.29 ? Math.sign(projection) : 0;
    goTo(event.type === 'pointerup' ? index + step : index, speed);
  };

  return (
    <div role="group" aria-label="Browse leagues" className="relative flex min-h-0 w-full flex-1 flex-col text-center text-white"
      onKeyDown={(event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        goTo(index + (event.key === 'ArrowLeft' ? -1 : 1));
      }}>
      <span aria-hidden className={styles.shade} />
      <div dir="ltr" className="flex min-h-0 w-full flex-1 cursor-grab select-none overflow-clip [touch-action:pan-y_pinch-zoom] active:cursor-grabbing"
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0 || drag.current || (event.target as Element).closest('button')) return;
          const el = event.currentTarget;
          el.setPointerCapture(event.pointerId);
          drag.current = {
            id: event.pointerId, width: track.current?.clientWidth || el.clientWidth, origin: position.get(),
            x: event.clientX, y: event.clientY, lastX: event.clientX,
            lastTime: event.timeStamp, speed: 0, moved: false,
          };
        }}
        onPointerMove={(event) => {
          const gesture = drag.current;
          if (!gesture || gesture.id !== event.pointerId) return;
          const dx = gesture.x - event.clientX;
          if (!gesture.moved) {
            if (Math.abs(dx) < 4 || Math.abs(dx) < Math.abs(event.clientY - gesture.y)) return;
            gesture.moved = true;
            position.stop();
            gesture.origin = position.get();
          }
          const elapsed = event.timeStamp - gesture.lastTime;
          if (elapsed > 0) {
            const speed = (gesture.lastX - event.clientX) * 1000 / (elapsed * gesture.width);
            gesture.speed = 0.6 * speed + 0.4 * gesture.speed;
          }
          gesture.lastX = event.clientX;
          gesture.lastTime = event.timeStamp;
          const offset = Math.max(-1, Math.min(1, dx / gesture.width));
          position.set(clamp(gesture.origin + offset));
        }}
        onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
        <motion.div ref={track} className="mx-auto flex w-full will-change-transform" style={{ transform }}>
          {view.leagues.map((league, i) => {
            const title = leagueTitle(league.label);
            const locked = leagueLocked(view, i);
            return (
              <div key={i} inert={i !== index} className="flex w-full shrink-0 flex-col">
                <div className="px-5">
                  <h1 className="px-9 leading-tight">
                    <button type="button" aria-haspopup="dialog" aria-expanded={expanded} onClick={() => onOpen(i)}
                      className="inline-flex min-h-11 max-w-full items-center justify-center gap-1 text-[21px] font-bold tracking-tight text-white focus-visible:outline-white narrow:text-lg">
                      <span className="min-w-0 text-balance [overflow-wrap:anywhere]">{title}</span>
                      <span className="sr-only"> · See league goals and gifts</span>
                      <ChevronDown aria-hidden className="size-5 shrink-0 opacity-80" strokeWidth={3} />
                    </button>
                  </h1>
                  <p className="-mt-1 min-h-5 text-[14px] font-semibold text-white"><LeagueLine view={view} league={i} /></p>
                </div>
                <div aria-hidden className={styles.scene}>
                  <LeapThrone league={i} locked={locked} className={styles.throne}>
                    {i === view.league
                      ? <span className={styles.frog}><MomentFrog /></span>
                      : locked ? <span className={styles.lock} data-shown={i === index || undefined}><LeapLock /></span>
                      : <GiftImage view={view} rewards={league.weekRewards} className={styles.gift} />}
                  </LeapThrone>
                </div>
              </div>
            );
          })}
        </motion.div>
      </div>
      <span className="sr-only" aria-live="polite">{view.leagues[index]?.label}</span>
      {[-1, 1].map((delta) => {
        const neighbor = view.leagues[index + delta];
        const Arrow = delta < 0 ? ChevronLeft : ChevronRight;
        return neighbor && (
          <button key={delta} type="button" onClick={() => goTo(index + delta)}
            aria-label={`Preview ${neighbor.label}`}
            className={cn('absolute z-10 grid size-11 place-items-center rounded-full focus-visible:outline-white active:scale-90',
              styles.arrow, delta < 0 ? 'left-2' : 'right-2')}>
            <Arrow className="size-7 rounded-full bg-black/20 p-1 text-white" strokeWidth={3} />
          </button>
        );
      })}
    </div>
  );
}
