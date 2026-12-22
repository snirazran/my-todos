'use client';

import { useRef, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import type { LeapView } from '@/lib/leap/types';
import { cn } from '@/lib/utils';
import { playTick } from '@/lib/catchSounds';
import { leagueTitle } from './leapCopy';
import { GiftImage, MomentFrog, Perch } from './moments/pieces';
import styles from './LeagueShowcase.module.css';

function LeagueLily({ view, league }: { view: LeapView; league: number }) {
  return (
    <div aria-hidden className={styles.scene}>
      <Perch league={league} className={styles.perch}>
        {league === view.league
          ? <span className={styles.frog}><MomentFrog /></span>
          : <GiftImage view={view} rewards={view.leagues[league].weekRewards} className={styles.gift} />}
      </Perch>
    </div>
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
    <div role="group" aria-label="Browse leagues" className="relative w-full text-center text-white"
      onKeyDown={(event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        goTo(index + (event.key === 'ArrowLeft' ? -1 : 1));
      }}>
      <div dir="ltr" className="w-full cursor-grab select-none overflow-clip [touch-action:pan-y_pinch-zoom] active:cursor-grabbing"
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
        <motion.div ref={track} className="mx-auto flex w-[min(100%,calc(50%+10rem))] will-change-transform" style={{ transform }}>
          {view.leagues.map((league, i) => {
            const title = leagueTitle(league.label);
            return (
              <div key={i} inert={i !== index} className="w-full shrink-0">
                <LeagueLily view={view} league={i} />
                <div className="relative z-10 px-4 pb-1">
                  <h1 className="text-[18px] font-black leading-tight tracking-tight narrow:text-base">
                    <button type="button" aria-haspopup="dialog" aria-expanded={expanded} onClick={() => onOpen(i)}
                      className="inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-full bg-white py-2 pl-5 pr-2.5 text-[#1b4a3d] shadow-[0_4px_0_rgb(4_34_40/0.36)] focus-visible:outline-white active:translate-y-[3px] active:shadow-none">
                      <span className="min-w-0 text-balance [overflow-wrap:anywhere]">{i !== view.league && 'Preview · '}{title}</span>
                      <span className="sr-only"> · See league goals and gifts</span>
                      <ChevronDown aria-hidden className="size-6 shrink-0 rounded-full bg-[#1b4a3d]/10 p-0.5" strokeWidth={3} />
                    </button>
                  </h1>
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
            <Arrow className="size-8 rounded-full bg-white/85 p-1 text-[#1b4a3d]" strokeWidth={3} />
          </button>
        );
      })}
    </div>
  );
}
