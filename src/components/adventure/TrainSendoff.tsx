'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Zap } from 'lucide-react';
import Frog, { type FrogHandle, type WardrobeSlot } from '@/components/ui/frog';
import { RewardFly } from '@/components/ui/FlyAmount';
import { FlyCounter } from '@/components/ui/FlyCounter';
import { STAGE_BACKDROP, STAGE_WINDOW } from '@/components/ui/stageWindow';
import { SheetEnteredContext, useEntrance } from '@/lib/sheetEntered';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { useAutoPopupHold } from '@/lib/popupGate';
import { flyFliesToCounter, parkFlies } from '@/lib/flyFlight';
import { playTrainDepart, playWhistle, primeWhistle } from '@/lib/catchSounds';
import { hapticHeavy, hapticSuccess } from '@/lib/haptics';
import {
  ADVENTURE_ENERGY_MAX,
  ADVENTURE_TASK_BOOST_MS,
  formatTripLeft,
} from '@/lib/adventure/adventure';
import { cn } from '@/lib/utils';
import type { HomeFrame } from './homeFrame';
import { SENDOFF_ART } from './sendoffArt';
import { SteamWipe } from './SteamWipe';
import { Still } from './Still';
import { TrainArt } from './TrainArt';
import styles from './TrainSendoff.module.css';

const HOLD_REASON = 'train-sendoff';
const LEAP_DELAY_MS = 90;
const LEAP_MS = 900;
const LAND_MS = LEAP_DELAY_MS + LEAP_MS;
const ARRIVED_MS = 1250;
const PULL_OUT_MS = 780;
const STEAM_MS = 1650;
const STILL_LINGER_MS = 220;
const QUIET_EXIT_MS = 700;
const MAX_FLIES_SHOWN = 5;
const BOOST_MINUTES = ADVENTURE_TASK_BOOST_MS / 60_000;

type Phase = 'arrive' | 'wait' | 'wave' | 'leave';

const titles = (who: string) => [
  `You earned ${who} a train ride!`,
  `${who.charAt(0).toUpperCase()}${who.slice(1)}’s train is here!`,
  `Your goals got ${who} a ticket!`,
];

export function TrainSendoff({
  frogName,
  trip,
  flies,
  balance,
  endsAt,
  home,
  indices,
  onBoard,
  onCovered,
  onDone,
}: {
  frogName: string | null;
  trip: number;
  flies: number;
  balance: number;
  endsAt: number;
  home: HomeFrame | null;
  indices?: Partial<Record<WardrobeSlot, number>>;
  onBoard: () => void;
  onCovered?: () => void;
  onDone: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const { entered, markEntered } = useEntrance(true);
  const [phase, setPhase] = useState<Phase>(reduceMotion ? 'wait' : 'arrive');
  const [steam, setSteam] = useState(false);
  const [covered, setCovered] = useState(false);
  const [landed, setLanded] = useState(false);
  const [dressed, setDressed] = useState(false);
  const [frogLive, setFrogLive] = useState(false);
  const [leaping, setLeaping] = useState(false);
  const [away] = useState(() => formatTripLeft(endsAt - Date.now()));
  const rootRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const seatRef = useRef<HTMLDivElement | null>(null);
  const hopRef = useRef<HTMLDivElement | null>(null);
  const counterRef = useRef<HTMLDivElement | null>(null);
  const fliesRef = useRef<HTMLSpanElement | null>(null);
  const frogRef = useRef<FrogHandle | null>(null);
  const boarded = useRef(false);
  const timers = useRef<number[]>([]);
  const markDressed = useCallback(() => setDressed(true), []);

  useRegisterOpenSheet(!covered);
  useAutoPopupHold(HOLD_REASON, true);

  const who = frogName ?? 'your frog';
  const choices = titles(who);
  const title = choices[Math.floor(trip / 86_400_000) % choices.length];
  const sent = phase === 'wave' || phase === 'leave';

  useEffect(() => {
    primeWhistle();
    document.body.style.overflow = 'hidden';
    rootRef.current?.focus({ preventScroll: true });
    const pending = timers.current;
    return () => {
      document.body.style.overflow = '';
      pending.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  useEffect(() => {
    if (!dressed) return;
    const timer = window.setTimeout(() => setFrogLive(true), STILL_LINGER_MS);
    return () => window.clearTimeout(timer);
  }, [dressed]);

  const leapt = useRef(false);
  useLayoutEffect(() => {
    const seat = seatRef.current;
    const hop = hopRef.current;
    const scene = sceneRef.current;
    if (leapt.current || reduceMotion || !home || !seat || !hop || !scene) return;
    leapt.current = true;
    seat.style.animation = 'none';
    const to = seat.getBoundingClientRect();
    seat.style.animation = '';
    const stage = scene.getBoundingClientRect();
    const from = home.frogBox;
    const middle = from.left + from.width / 2;
    if (!to.width || from.top < stage.top - from.height / 2 || from.bottom > stage.bottom ||
        middle < stage.left || middle > stage.right) return;
    const scale = from.width / to.width;
    const x = from.left - to.left;
    const y = from.top - to.top;
    const ceiling = stage.top - to.top - to.height * 0.42;
    const peak = Math.min(y, Math.max(ceiling, Math.min(y, 0) - to.height * 0.42));
    const timing = { duration: LEAP_MS, delay: LEAP_DELAY_MS, fill: 'backwards' } as const;
    setLeaping(true);
    seat.animate(
      [{ transform: `translateX(${x}px)` }, { transform: 'none' }],
      { ...timing, easing: 'cubic-bezier(0.4, 0.1, 0.6, 0.9)' },
    );
    hop.animate(
      [
        { transform: `translateY(${y}px) scale(${scale})`, easing: 'cubic-bezier(0.3, 0, 0.6, 1)' },
        { transform: `translateY(${y}px) scale(${scale * 1.1}, ${scale * 0.84})`, offset: 0.16, easing: 'cubic-bezier(0.15, 0.7, 0.4, 1)' },
        { transform: `translateY(${peak}px) scale(${(1 + scale) / 2 * 0.95}, ${(1 + scale) / 2 * 1.07})`, offset: 0.55, easing: 'cubic-bezier(0.6, 0, 0.85, 0.5)' },
        { transform: 'translateY(0) scale(0.96, 1.05)', offset: 0.86, easing: 'cubic-bezier(0.2, 0.8, 0.4, 1)' },
        { transform: 'translateY(0) scale(1.1, 0.86)', offset: 0.93, easing: 'cubic-bezier(0.3, 0, 0.4, 1)' },
        { transform: 'none' },
      ],
      timing,
    );
  }, [home, reduceMotion]);

  useEffect(() => {
    if (reduceMotion) return;
    const land = window.setTimeout(() => {
      hapticSuccess();
      playWhistle();
    }, LAND_MS - 60);
    const stop = window.setTimeout(() => {
      setPhase((current) => (current === 'arrive' ? 'wait' : current));
      if (!boarded.current) frogRef.current?.fireEmote('hop');
    }, ARRIVED_MS);
    return () => {
      window.clearTimeout(land);
      window.clearTimeout(stop);
    };
  }, [reduceMotion]);

  const board = useCallback(() => {
    if (boarded.current) return;
    boarded.current = true;
    hapticHeavy();
    playTrainDepart();
    onBoard();
    if (flies > 0) {
      const marks = Array.from(fliesRef.current?.querySelectorAll('canvas') ?? [], (mark) =>
        mark.getBoundingClientRect(),
      );
      flyFliesToCounter({
        from: marks[0] ?? new DOMRect(window.innerWidth / 2, window.innerHeight * 0.7, 40, 40),
        parked: parkFlies(marks),
        to: counterRef.current,
        count: flies,
        onFirstLand: () => setLanded(true),
      });
    }
    setPhase('wave');
    if (reduceMotion) {
      timers.current.push(window.setTimeout(onDone, QUIET_EXIT_MS));
      return;
    }
    frogRef.current?.fireEmote('celebrate');
    timers.current.push(
      window.setTimeout(() => setPhase('leave'), PULL_OUT_MS),
      window.setTimeout(() => setSteam(true), STEAM_MS),
    );
  }, [flies, onBoard, onDone, reduceMotion]);

  useEffect(() => {
    if (covered) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      board();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [board, covered]);

  if (typeof document === 'undefined') return null;

  const rise = (delay: number) =>
    reduceMotion
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.2 } }
      : {
          initial: { opacity: 0, y: 18 },
          animate: { opacity: 1, y: 0 },
          transition: { delay, type: 'spring' as const, duration: 0.5, bounce: 0.25 },
        };

  const scene = (
    <div ref={sceneRef} data-phase={phase} className={cn(styles.scene, 'relative min-h-[15rem] flex-1 overflow-hidden')}>
      <span aria-hidden className={styles.view} style={{ backgroundImage: `url(${SENDOFF_ART.view})` }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={SENDOFF_ART.near} alt="" draggable={false} className={styles.cloud} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={SENDOFF_ART.far} alt="" draggable={false} className={styles.cloud} data-far="" />
      <span aria-hidden className={styles.track} />
      <div className={styles.ride}>
        <div className={styles.rock}>
          <div className={styles.train}>
            <TrainArt />
            <span aria-hidden className={styles.chimney}>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={styles.puff} style={{ '--i': i } as CSSProperties} />
              ))}
            </span>
          </div>
          <div ref={seatRef} className={cn(styles.seat, !leaping && styles.seatRides)}>
            <div ref={hopRef} className={styles.hop}>
              <SheetEnteredContext.Provider value={entered}>
                <Frog
                  ref={frogRef}
                  width="100%"
                  height="100%"
                  visualOffsetY={0}
                  indices={indices}
                  onDressed={markDressed}
                />
              </SheetEnteredContext.Provider>
              {home && !frogLive && <Still canvas={home.frog} />}
            </div>
          </div>
        </div>
      </div>
      <span aria-hidden className={styles.bank} />
      {flies > 0 && (
        <motion.div
          ref={counterRef}
          {...rise(0.5)}
          className="absolute left-4 top-[calc(env(safe-area-inset-top)+0.75rem)] z-20 rounded-2xl shadow-[0_3px_10px_rgba(60,35,10,0.22)] framed:top-4"
        >
          <FlyCounter variant="mobile" alwaysCelebrate balance={landed ? balance + flies : balance} />
        </motion.div>
      )}
    </div>
  );

  const panel = (
    <div className="relative z-10 -mt-8 shrink-0 rounded-t-[32px] bg-background px-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-6 shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)] short-screen:pt-5">
      <div className="relative mx-auto flex w-full max-w-sm flex-col items-center text-center">
        <motion.div {...rise(0.15)} className={cn('w-full', styles.words)} data-gone={sent || undefined} aria-hidden={sent}>
          <span className="flex items-center justify-center gap-2 text-[14px] font-black leading-none text-[#447d3f] dark:text-[#93cf8a]">
            <span aria-hidden className="flex gap-1">
              {Array.from({ length: ADVENTURE_ENERGY_MAX }, (_, i) => (
                <motion.span
                  key={i}
                  initial={reduceMotion ? false : { scale: 0, rotate: -30 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: 0.35 + i * 0.13, type: 'spring', duration: 0.45, bounce: 0.5 }}
                  className={styles.bolt}
                >
                  <Zap className="h-[15px] w-[15px] fill-current" strokeWidth={2.5} />
                </motion.span>
              ))}
            </span>
            {ADVENTURE_ENERGY_MAX} goals done
          </span>
          <h2 id="train-sendoff-title" className="mt-3 text-balance text-[28px] font-black leading-[1.1] tracking-[-0.015em] text-foreground short-screen:text-[25px]">
            {title}
          </h2>
          <p className="mt-2 text-balance text-[17px] font-semibold leading-snug text-foreground/80 short-screen:text-[16px]">
            Back in {away} with a story. Every goal you finish cuts {BOOST_MINUTES} min off the trip.
          </p>
          {flies > 0 && (
            <div className={cn('mt-4 short-screen:mt-3', styles.reward)}>
              <span ref={fliesRef} aria-hidden className={cn('flex shrink-0', sent && 'invisible')}>
                {Array.from({ length: Math.min(flies, MAX_FLIES_SHOWN) }, (_, i) => (
                  <RewardFly key={i} size={58} className={cn('size-9', i > 0 && '-ml-2.5')} />
                ))}
              </span>
              <span className="text-[16px] font-black leading-tight">
                +{flies} {flies === 1 ? 'fly' : 'flies'} for the send-off
              </span>
            </div>
          )}
        </motion.div>
        <p className={styles.bye} data-shown={sent || undefined} aria-hidden={!sent}>
          Have fun, {who}!
        </p>
        <motion.div {...rise(0.3)} className={cn('mt-5 w-full short-screen:mt-4', styles.words)} data-gone={sent || undefined}>
          <button type="button" onClick={board} disabled={sent} className="talk-gold-button">
            All aboard!
          </button>
        </motion.div>
      </div>
    </div>
  );

  return createPortal(
    <>
      {!covered && (
        <motion.div
          ref={rootRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="train-sendoff-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          onAnimationComplete={markEntered}
          className={cn('fixed inset-0 z-[10002] flex select-none flex-col overflow-clip bg-background outline-none framed:bg-transparent', STAGE_BACKDROP)}
        >
          <div className={cn('relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background framed:flex-none', STAGE_WINDOW)}>
            {scene}
            {panel}
          </div>
        </motion.div>
      )}
      {steam && (
        <SteamWipe
          className="fixed inset-0 z-[10060]"
          onCovered={() => {
            setCovered(true);
            onCovered?.();
          }}
          onDone={onDone}
        />
      )}
    </>,
    document.body,
  );
}
