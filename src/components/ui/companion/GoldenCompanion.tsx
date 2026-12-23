'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Pencil } from 'lucide-react';
import type { FrogHandle } from '@/components/ui/frog';
import { useCompanion } from '@/hooks/useCompanion';
import { playPop } from '@/lib/catchSounds';
import { CompanionFlight, type CompanionMood, type Point, type Stage } from '@/lib/companion/flight';
import { useFrogodoroStore } from '@/lib/frogodoroStore';
import { hapticImpact, hapticSelect } from '@/lib/haptics';
import { isScreenBusy, whenScreenIsFree } from '@/lib/popupGate';
import { usePlusWelcomeQueue } from '@/lib/plus/welcomeQueue';
import { useRiveIdlePause } from '@/lib/riveIdlePause';
import { useRiveInteractionPause } from '@/lib/riveInteractionPause';
import { ROOM_DARK_ATTRIBUTE } from '@/lib/room/concept';
import { WARDROBE_EQUIPPED_EVENT } from '@/lib/wardrobeTryOnStore';
import { Firefly } from './Firefly';
import { tricks } from './tricks';
import styles from './GoldenCompanion.module.css';

const MeetCompanion = dynamic(
  () => import('./MeetCompanion').then((m) => m.MeetCompanion),
  { ssr: false },
);

const ARTBOARD = { width: 128, height: 144, artWidth: 93, artTop: 66.4, artBottom: 117.75 };
const SIZE = 0.38;
const BODY_Y = 0.6;
const EDGE = 0.46;
const PILL_MS = 6500;
const STAR = 3;
const SPOOK_DAY_KEY = 'frogress.companion-spook';
const SPOOK_CHECK_MS = 1500;
const BUSY_TARGETS =
  'button, a[href], input, textarea, select, label, [role="button"], [role="link"], [role="tab"], [role="dialog"], [data-row]';
const MEET_DELAY_MS = 1400;
const SPARED = [
  'Just looking.\nOld habits.',
  'I wasn’t going to!\n...Probably.',
  'That was a yawn.\nJust a yawn.',
  'So shiny...\nNo. Friend. Friend!',
];
const GLINT = [
  { boxShadow: '0 0 0 0 rgb(245 180 40 / 0)' },
  { boxShadow: '0 0 0 4px rgb(245 180 40 / .95)', offset: 0.3 },
  { boxShadow: '0 0 0 2px rgb(245 180 40 / .55)', offset: 0.65 },
  { boxShadow: '0 0 0 4px rgb(245 180 40 / .95)' },
];

export type CompanionHome = {
  ready: boolean;
  catching: boolean;
  cleared: boolean;
  meet: boolean;
  onMet: () => void;
  onMouth: (open: boolean) => void;
  onSay: (text: string) => void;
  goals?: () => HTMLElement[];
};

type Trail = { trick: number; key: number; left: number; top: number; scale: number; fading: boolean };

function tookSpookToday() {
  try {
    const today = new Date().toDateString();
    if (window.localStorage.getItem(SPOOK_DAY_KEY) === today) return true;
    window.localStorage.setItem(SPOOK_DAY_KEY, today);
    return false;
  } catch {
    return true;
  }
}

export function GoldenCompanion({ frogRef, show, home, alwaysPlay = false }: {
  frogRef: RefObject<FrogHandle | null>;
  show?: boolean;
  home?: CompanionHome;
  alwaysPlay?: boolean;
}) {
  const mine = useCompanion();
  const active = show ?? mine.active;
  const [stage, setStage] = useState<'meet' | 'rename' | null>(null);
  const [rename, setRename] = useState(false);
  const meet = active && !!home?.meet;
  const thanksFirst = usePlusWelcomeQueue((s) => s.pending);
  const waiting = meet && !!home?.ready && !home.catching && !thanksFirst;
  const homeRef = useRef(home);
  useEffect(() => { homeRef.current = home; });
  useEffect(() => {
    if (!waiting) return;
    return whenScreenIsFree(() => {
      setRename(false);
      setStage('meet');
    }, { initialDelayMs: MEET_DELAY_MS });
  }, [waiting]);
  if (!active) return null;
  return (
    <>
      <span className="sr-only">Frogress Plus member</span>
      {!meet && (
        <Companion frogRef={frogRef} home={home} alwaysPlay={alwaysPlay}
          name={show === undefined ? mine.name : 'Firefly'} named={mine.named}
          onRename={() => { setRename(true); setStage('rename'); }} />
      )}
      {home && (
        <MeetCompanion open={stage !== null} rename={rename} onClose={() => {
          if (stage === 'meet') homeRef.current?.onMet();
          setStage(null);
        }} />
      )}
    </>
  );
}

function Companion({ frogRef, home, alwaysPlay, name, named, onRename }: {
  frogRef: RefObject<FrogHandle | null>;
  home?: CompanionHome;
  alwaysPlay: boolean;
  name: string;
  named: boolean;
  onRename: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const fly = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLSpanElement>(null);
  const turn = useRef<HTMLSpanElement>(null);
  const line = useRef<SVGSVGElement>(null);
  const flight = useRef<CompanionFlight | null>(null);
  const homeRef = useRef(home);
  const liveRef = useRef(false);
  const nextTrick = useRef(0);
  const glint = useRef<Animation | null>(null);
  const [size, setSize] = useState(0);
  const [flapping, setFlapping] = useState(true);
  const [mood, setMood] = useState<CompanionMood>('happy');
  const [trail, setTrail] = useState<Trail | null>(null);
  const [pill, setPill] = useState<{ key: number; pick: boolean } | null>(null);
  const [errand, setErrand] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const reduceMotion = !!useReducedMotion();
  const sheetPause = useRiveInteractionPause((s) => s.count > 0);
  const idle = useRiveIdlePause((s) => s.idle);
  const live = !reduceMotion && !idle && (!sheetPause || alwaysPlay) && (onScreen || errand);

  useEffect(() => {
    homeRef.current = home;
    liveRef.current = live;
  });

  const stage = useCallback((): Stage => {
    const el = host.current;
    const width = el?.offsetWidth || 170;
    const height = el?.offsetHeight || 191;
    const rect = el?.getBoundingClientRect();
    const scale = Math.min(width / ARTBOARD.width, height / ARTBOARD.height);
    const top = (height - ARTBOARD.height * scale) / 2;
    const half = width * SIZE * EDGE;
    return {
      x: width / 2,
      head: top + ARTBOARD.artTop * scale,
      floor: top + ARTBOARD.artBottom * scale,
      unit: ARTBOARD.artWidth * scale,
      left: half - (rect?.left ?? 0),
      right: document.documentElement.clientWidth - (rect?.left ?? 0) - half,
      top: -height,
    };
  }, []);

  const local = useCallback((x: number, y: number): Point => {
    const rect = host.current?.getBoundingClientRect();
    return { x: x - (rect?.left ?? 0), y: y - (rect?.top ?? 0) };
  }, []);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const measure = () => setSize(Math.round(el.offsetWidth * SIZE));
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    const seen = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    seen.observe(el);
    return () => {
      resize.disconnect();
      seen.disconnect();
    };
  }, []);

  const paint = useCallback(() => {
    const now = flight.current;
    if (!now || !fly.current || !body.current || !turn.current || !size) return;
    const { pos, front, depth, squash, tilt } = now;
    fly.current.style.zIndex = front ? '10' : '-1';
    fly.current.style.transform = `translate3d(${pos.x - size / 2}px, ${pos.y - size * BODY_Y}px, 0) scale(${depth})`;
    body.current.style.transform = `scale(${1 + squash * 0.14}, ${1 - squash * 0.2})`;
    turn.current.style.transform = `rotate(${tilt * now.turn}deg)`;
    turn.current.style.setProperty('--look', String(-now.turn));
    if (now.trailing >= 0) line.current?.style.setProperty('--left', String(1 - now.trailing));
    setFlapping(now.flapping);
    setMood(now.mood);
  }, [size]);

  useEffect(() => {
    if (!size) return;
    const world = {
      size,
      stage,
      surface: (x: number) => {
        const rect = host.current?.getBoundingClientRect();
        const top = rect && frogRef.current?.topAt(rect.left + x);
        return rect && typeof top === 'number' ? top - rect.top : null;
      },
      calm: () =>
        document.documentElement.hasAttribute(ROOM_DARK_ATTRIBUTE) ||
        (useFrogodoroStore.getState().timerActive && useFrogodoroStore.getState().isRunning),
      talking: () => !!host.current?.parentElement?.querySelector('.frog-bubble'),
      ready: () => homeRef.current?.ready !== false,
    };
    flight.current = new CompanionFlight(world);
    if (!reduceMotion) return;
    const settle = () => {
      flight.current?.settle();
      paint();
    };
    settle();
    const timer = window.setInterval(settle, 1500);
    return () => window.clearInterval(timer);
  }, [size, stage, frogRef, reduceMotion, paint]);

  useEffect(() => {
    if (!live || !size) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      flight.current?.step((now - last) / 1000);
      last = now;
      paint();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, size, paint]);

  const openPill = useCallback(() => {
    setPill({ key: Date.now(), pick: (homeRef.current?.goals?.().length ?? 0) > 1 });
  }, []);

  useEffect(() => {
    if (!pill) return;
    const timer = window.setTimeout(() => setPill(null), PILL_MS);
    return () => window.clearTimeout(timer);
  }, [pill]);

  const endErrand = useCallback(() => {
    glint.current?.cancel();
    glint.current = null;
    setErrand(false);
  }, []);

  const perform = useCallback((index: number, after?: () => void) => {
    const now = flight.current;
    if (!now) return;
    const trick = tricks[index];
    const { x, floor, unit } = stage();
    const scale = unit * 0.0061;
    const base = floor - unit * 0.08;
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', trick.around);
    const length = path.getTotalLength();
    const key = performance.now();
    setTrail({ trick: index, key, scale, left: x - 220 * scale, top: base - 211 * scale, fading: false });
    now.play(now.trick({
      seconds: trick.seconds,
      at: (progress) => {
        const point = path.getPointAtLength(progress * length);
        return { x: x + (point.x - 220) * scale, y: base + (point.y - 211) * scale };
      },
    }, () => {
      setTrail((shown) => (shown?.key === key ? { ...shown, fading: true } : shown));
      after?.();
    }));
    frogRef.current?.fireEmote(trick.emote);
  }, [frogRef, stage]);

  const catching = !!home?.catching;
  const cleared = !!home?.cleared;
  const wasCatching = useRef(false);
  const clearedBefore = useRef(cleared);
  useEffect(() => {
    if (catching === wasCatching.current) return;
    wasCatching.current = catching;
    if (catching) {
      clearedBefore.current = cleared;
      setTrail(null);
      setPill(null);
      endErrand();
      homeRef.current?.onMouth(false);
    }
    flight.current?.startle(catching);
    if (catching || !cleared || clearedBefore.current || reduceMotion) return;
    const timer = window.setInterval(() => {
      if (!liveRef.current || host.current?.parentElement?.querySelector('.frog-bubble')) return;
      window.clearInterval(timer);
      perform(STAR);
    }, 900);
    return () => window.clearInterval(timer);
  }, [catching, cleared, endErrand, perform, reduceMotion]);

  useEffect(() => {
    const cheer = () => {
      const now = flight.current;
      if (now && !home) now.play(now.cheer());
    };
    window.addEventListener(WARDROBE_EQUIPPED_EVENT, cheer);
    return () => window.removeEventListener(WARDROBE_EQUIPPED_EVENT, cheer);
  }, [home]);

  const ready = !!home?.ready;
  useEffect(() => {
    if (!ready || !live) return;
    const since = Date.now();
    const patience = 45_000 + Math.random() * 60_000;
    const timer = window.setInterval(() => {
      const now = flight.current;
      const act = homeRef.current;
      if (!now || !act || Date.now() - since < patience || act.catching || isScreenBusy()) return;
      if (host.current?.parentElement?.querySelector('.frog-bubble')) return;
      if (useFrogodoroStore.getState().timerActive) return;
      window.clearInterval(timer);
      if (tookSpookToday()) return;
      now.play(now.spook({
        open: () => act.onMouth(true),
        spare: () => {
          act.onMouth(false);
          frogRef.current?.fireEmote('sweat');
          act.onSay(SPARED[Math.floor(Math.random() * SPARED.length)]);
        },
      }));
    }, SPOOK_CHECK_MS);
    return () => {
      window.clearInterval(timer);
      homeRef.current?.onMouth(false);
    };
  }, [ready, live, frogRef]);

  useEffect(() => {
    const room = host.current?.closest('[data-fly-hero]');
    if (!room || !live) return;
    let down: { x: number; y: number; at: number } | null = null;
    const press = (event: PointerEvent) => {
      down = event.isPrimary ? { x: event.clientX, y: event.clientY, at: event.timeStamp } : null;
    };
    const release = (event: PointerEvent) => {
      const { clientX, clientY } = event;
      const from = down;
      down = null;
      if (!from || event.timeStamp - from.at > 500 || Math.hypot(clientX - from.x, clientY - from.y) > 10) return;
      const rect = room.getBoundingClientRect();
      if (clientY > rect.bottom || clientY < Math.max(rect.top, 60)) return;
      const target = event.target instanceof Element ? event.target : null;
      const now = flight.current;
      if (!now || target?.closest(BUSY_TARGETS) || isScreenBusy() || homeRef.current?.catching) return;
      if (homeRef.current && !homeRef.current.ready) return;
      if (frogRef.current?.hitTest(clientX, clientY)) return;
      endErrand();
      now.play(now.come(local(clientX, clientY)));
    };
    const cancel = () => { down = null; };
    document.addEventListener('pointerdown', press, { passive: true });
    document.addEventListener('pointerup', release, { passive: true });
    document.addEventListener('pointercancel', cancel, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', press);
      document.removeEventListener('pointerup', release);
      document.removeEventListener('pointercancel', cancel);
    };
  }, [live, frogRef, local, endErrand]);

  const greet = () => {
    if (catching) return;
    const index = nextTrick.current % tricks.length;
    nextTrick.current += 1;
    hapticSelect();
    playPop(index + 2);
    endErrand();
    const menu = home ? openPill : undefined;
    setPill(null);
    if (!reduceMotion) {
      perform(index, menu);
      return;
    }
    frogRef.current?.fireEmote(tricks[index].emote);
    menu?.();
  };

  const pickGoal = () => {
    const now = flight.current;
    const cards = homeRef.current?.goals?.() ?? [];
    const chosen = cards[cards.length - 1];
    setPill(null);
    if (!now || !chosen) return;
    hapticSelect();
    const { top, bottom } = chosen.getBoundingClientRect();
    if (top < 90 || bottom > window.innerHeight - 150) {
      chosen.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    }
    const shine = () => {
      hapticImpact();
      glint.current?.cancel();
      glint.current = chosen.animate(GLINT, { duration: 1400, iterations: reduceMotion ? 2 : 5, easing: 'ease-in-out' });
    };
    if (reduceMotion) {
      shine();
      return;
    }
    setErrand(true);
    setTrail(null);
    now.play(now.point(cards.map((card) => () => {
      const rect = card.getBoundingClientRect();
      return local(rect.right - Math.min(112, rect.width * 0.3), rect.top + 3);
    }), {
      chosen: shine,
      back: () => {
        glint.current?.cancel();
        glint.current = null;
        window.setTimeout(() => setErrand(false), 2500);
      },
    }));
  };

  const drawn = trail && tricks[trail.trick];
  const pillTop = stageFloor(size);

  return (
    <div ref={host} className="pointer-events-none absolute inset-0">
      {trail && drawn && (
        <svg key={trail.key} ref={line} aria-hidden className={styles.trail} data-fading={trail.fading || undefined}
          width={440 * trail.scale} height={255 * trail.scale} viewBox="0 0 440 255"
          onTransitionEnd={() => setTrail((shown) => (shown?.key === trail.key ? null : shown))}
          style={{ left: trail.left, top: trail.top, '--left': 1 } as React.CSSProperties}>
          {[{ ink: drawn.shadow, width: 13 }, { ink: drawn.ink, width: 6.5 }].map(({ ink, width }) => (
            <path key={width} d={drawn.around} pathLength="1" strokeDasharray="1" fill="none" stroke={ink} strokeWidth={width}
              strokeLinecap="butt" strokeLinejoin="round" style={{ strokeDashoffset: 'var(--left)' }} />
          ))}
        </svg>
      )}
      <div ref={fly} className={styles.fly} style={{ width: size, height: size, visibility: size ? undefined : 'hidden' }}>
        <span aria-hidden className={styles.glow} />
        <span ref={body} className={styles.body}>
          <span ref={turn} className={styles.turn}>
            {size > 0 && <Firefly size={size} mood={mood} flapping={flapping && !reduceMotion} paused={!live} />}
          </span>
        </span>
        <button type="button" className={styles.touch} onClick={greet} aria-label={`${name}, your firefly. Ask for a trick`} />
      </div>
      <AnimatePresence>
        {pill && home && (
          <motion.div
            key="pill"
            className={styles.pill}
            style={{ top: pillTop, x: '-50%' }}
            initial={{ opacity: 0, y: reduceMotion ? 0 : -8, scale: reduceMotion ? 1 : 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.14 } }}
            transition={{ type: 'spring', stiffness: 480, damping: 30 }}
          >
            <button type="button" className={styles.name} onClick={() => { hapticSelect(); setPill(null); onRename(); }}
              aria-label={named ? `Rename ${name}` : 'Name your firefly'}>
              <span>{named ? name : 'Name your firefly'}</span>
              <Pencil size={15} strokeWidth={2.75} aria-hidden />
            </button>
            {pill.pick && (
              <button type="button" className={styles.ask} onClick={pickGoal}>Pick my next goal</button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function stageFloor(size: number) {
  const width = size / SIZE;
  return Math.round((ARTBOARD.artBottom / ARTBOARD.width) * width + 5);
}
