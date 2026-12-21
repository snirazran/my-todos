'use client';

import { useRef, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import type { LeapView } from '@/lib/leap/types';
import { cn } from '@/lib/utils';
import { leagueArt, leagueTitle, leapRule, promotionName } from './leapCopy';

function LeagueLily({ league }: { league: number }) {
  return (
    <div aria-hidden className="pointer-events-none relative mx-auto h-[178px] w-[205px] select-none">
      <div className="absolute inset-x-0 top-[104px] h-[50px] rounded-[50%] border-2 border-[#cfffee]/80 bg-[radial-gradient(ellipse,#083333_20%,#5fdfbd88_66%,#9be9db55)]">
        <div className="leap-pad-ripple absolute inset-0 rounded-[50%] border-2 border-[#a7fff0]" />
        <div className="leap-pad-ripple absolute inset-0 rounded-[50%] border-2 border-[#a7fff0] [animation-delay:-1.8s]" />
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={leagueArt(league)} alt="" width={500} height={430} draggable={false}
        className="leap-pond-bob absolute inset-x-0 bottom-[18px] w-full max-h-[150px] object-contain object-bottom brightness-110 saturate-[1.08] drop-shadow-[0_6px_3px_#07272880]" />
      <svg className="absolute -left-2 top-12 h-24 w-[220px] fill-[#fff7b2]" viewBox="0 0 220 96">
        <path className="leap-lily-glint" d="M34 6Q35 16 43 17Q35 18 34 28Q33 18 25 17Q33 16 34 6M10 64Q11 71 17 72Q11 73 10 80Q9 73 3 72Q9 71 10 64" />
        <path className="leap-lily-glint [animation-delay:-2.4s]" d="M184 22Q185 29 191 30Q185 31 184 38Q183 31 177 30Q183 29 184 22" />
        <circle cx="47" cy="9" r="2.4" /><circle cx="193" cy="42" r="2" />
      </svg>
    </div>
  );
}

export function LeagueShowcase({ view, onOpen, expanded }: {
  view: LeapView;
  onOpen?: (index: number) => void;
  expanded?: boolean;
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
                <div className={onOpen ? 'h-[142px] origin-top scale-[0.8]' : 'short-screen:h-[134px] short-screen:origin-top short-screen:scale-75'}>
                  <LeagueLily league={i} />
                </div>
                <div className="mt-2 px-4 pb-1">
                  {onOpen ? (
                    <h1 className="text-[18px] font-black leading-tight tracking-tight narrow:text-base">
                      <button type="button" aria-haspopup="dialog" aria-expanded={expanded} onClick={() => onOpen(i)}
                        className="inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-full bg-[#155d54] py-2 pl-4 pr-2 ring-1 ring-inset ring-white/30 hover:bg-[#217565] focus-visible:outline-white active:translate-y-0.5">
                        <span className="min-w-0 text-balance [overflow-wrap:anywhere]">{i !== view.league && 'Preview · '}{title}</span>
                        <span className="sr-only"> · See league goals and gifts</span>
                        <ChevronDown aria-hidden className="size-6 shrink-0 rounded-full bg-black/20 p-0.5" strokeWidth={3} />
                      </button>
                    </h1>
                  ) : (
                    <h2 className="text-[19px] font-black leading-tight tracking-tight narrow:text-[17px]">{title}</h2>
                  )}
                  {!onOpen && i === view.league && (
                    <p className="mx-auto mt-2 flex min-h-8 max-w-[19rem] items-center justify-center gap-1.5 text-balance text-sm font-bold leading-snug">
                      {view.week.leap.reached && promotionName(view) && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={leagueArt(i + 1)} alt="" className="-mt-2 w-12 shrink-0" />
                      )}
                      {leapRule(view)}
                    </p>
                  )}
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
            className={cn('absolute top-20 grid size-11 place-items-center rounded-full text-white hover:bg-black/15 focus-visible:outline-white active:scale-90',
              onOpen ? 'top-16' : 'short-screen:top-14',
              delta < 0 ? 'left-[7%] narrow:left-1' : 'right-[7%] narrow:right-1')}>
            <Arrow className="size-7 rounded-full bg-[#053c38]/50 p-1" strokeWidth={3} />
          </button>
        );
      })}
    </div>
  );
}
