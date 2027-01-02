'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Pencil } from 'lucide-react';
import type { FrogHandle } from '@/components/ui/frog';
import type { FrogEmote } from '@/lib/frogEmotes';
import { useCompanion } from '@/hooks/useCompanion';
import { playPop } from '@/lib/catchSounds';
import { CompanionFlight, type CompanionMood, type CompanionProp as PropName, type CompanionSpark, type Point, type Stage, type StuntName } from '@/lib/companion/flight';
import { useCompanionMeeting } from '@/lib/companion/meeting';
import { nextOpening } from '@/lib/companion/openings';
import { hasArrived, lastSeen, markArrived, markGreeted, owesHello, perchOf, rememberPerch, watchAbsence } from '@/lib/companion/presence';
import { useFrogodoroStore } from '@/lib/frogodoroStore';
import { hapticImpact, hapticSelect } from '@/lib/haptics';
import { isScreenBusy, whenScreenIsFree } from '@/lib/popupGate';
import { usePlusWelcomeQueue } from '@/lib/plus/welcomeQueue';
import { useRiveIdlePause } from '@/lib/riveIdlePause';
import { useRiveInteractionPause } from '@/lib/riveInteractionPause';
import { ROOM_DARK_ATTRIBUTE } from '@/lib/room/concept';
import { WARDROBE_EQUIPPED_EVENT } from '@/lib/wardrobeTryOnStore';
import { CompanionProp } from './CompanionProp';
import { CompanionSparkle } from './CompanionSparkle';
import { Firefly } from './Firefly';
import { LightTrail } from './LightTrail';
import { hi, shapes, type Shape, type ShapeName } from './tricks';
import styles from './GoldenCompanion.module.css';

const MeetCompanion = dynamic(
  () => import('./MeetCompanion').then((m) => m.MeetCompanion),
  { ssr: false },
);

const ARTBOARD = { width: 128, height: 144, artWidth: 93, artTop: 66.4, artBottom: 117.75 };
const SIZE = 0.38;
const BODY_Y = 0.6;
const TAIL = 0.2;
const POND = { x: 0, y: -60, w: 440, h: 360 };
const EDGE = 0.46;
const PILL_MS = 6500;
const PILL_ROOM = 62;
const PILL_GAP = 13;
const DETAIL = 2;
const GAZE_MS = 2600;
const ROUTINE: Array<{ shape: ShapeName } | { stunt: StuntName }> = [
  { shape: 'heart' }, { stunt: 'kiss' }, { shape: 'crown' }, { stunt: 'peekaboo' }, { shape: 'flower' }, { stunt: 'firework' },
  { shape: 'wings' }, { stunt: 'spin' }, { shape: 'star' }, { stunt: 'lights' }, { shape: 'moon' }, { shape: 'loop' },
];
const ROUTINE_KEY = 'frogress.companion-act';
const MISSED_AFTER_MS = 2 * 86_400_000;
const HELLO_DELAY_MS = 900;
const HELLO_CHECK_MS = 250;
const HELLO_ROOM_MS = 30_000;
const SETTLE_BY_MS = 6000;
const MOVING_SURFACE_MS = 300;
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

type Spark = { key: number; kind: CompanionSpark; x: number; y: number; scale: number; flip: boolean };
type Trail = { shape: Shape; key: number; left: number; top: number; scale: number };

function zoomOf(el: HTMLElement | null) {
  return (el?.offsetWidth && el.getBoundingClientRect().width / el.offsetWidth) || 1;
}

function coarse(value: number) {
  return Math.round(value * 20) / 20;
}

function pageMoving() {
  return useRiveInteractionPause.getState().count > 0;
}

function readNumber(key: string) {
  try {
    return Number(window.localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}

function writeNumber(key: string, value: number) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {}
}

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

export function GoldenCompanion({ frogRef, show, home, who = 'me', alwaysPlay = false }: {
  frogRef: RefObject<FrogHandle | null>;
  show?: boolean;
  home?: CompanionHome;
  who?: string;
  alwaysPlay?: boolean;
}) {
  const mine = useCompanion();
  const active = show ?? mine.active;
  const [stage, setStage] = useState<'meet' | 'rename' | null>(null);
  const [rename, setRename] = useState(false);
  const [straight, setStraight] = useState(false);
  const meet = active && !!home?.meet;
  const thanksFirst = usePlusWelcomeQueue((s) => s.pending);
  const waiting = meet && !!home?.ready && !home.catching && !thanksFirst;
  const homeRef = useRef(home);
  useEffect(() => { homeRef.current = home; });
  const owed = !!home?.meet;
  const hosting = !!home;
  const free = waiting && stage === null;
  const asked = useCompanionMeeting((s) => s.asked);
  const later = useCompanionMeeting((s) => s.later);
  useEffect(() => {
    if (!hosting) return;
    useCompanionMeeting.setState({ owed, ready: free });
    return () => useCompanionMeeting.setState({ owed: false, ready: false });
  }, [hosting, owed, free]);
  useEffect(() => {
    if (!hosting || !asked) return;
    useCompanionMeeting.setState({ asked: false });
    setRename(false);
    setStraight(true);
    setStage('meet');
  }, [hosting, asked]);
  useEffect(() => {
    if (!free || later) return;
    return whenScreenIsFree(() => {
      setRename(false);
      setStraight(false);
      setStage('meet');
    }, { initialDelayMs: MEET_DELAY_MS });
  }, [free, later]);
  if (!active) return null;
  return (
    <>
      <span className="sr-only">Frogress Plus member</span>
      {!meet && (
        <Companion frogRef={frogRef} home={home} who={who} alwaysPlay={alwaysPlay}
          name={show === undefined ? mine.name : 'Firefly'} named={mine.named}
          onRename={() => { setRename(true); setStage('rename'); }} />
      )}
      {home && (
        <MeetCompanion open={stage !== null} rename={rename} straight={straight} onNotice={() => frogRef.current?.fireEmote('question')} onClose={() => {
          if (stage === 'meet') {
            markGreeted();
            homeRef.current?.onMet();
          }
          setStage(null);
        }} />
      )}
    </>
  );
}

function Companion({ frogRef, home, who, alwaysPlay, name, named, onRename }: {
  frogRef: RefObject<FrogHandle | null>;
  home?: CompanionHome;
  who: string;
  alwaysPlay: boolean;
  name: string;
  named: boolean;
  onRename: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const fly = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLSpanElement>(null);
  const turn = useRef<HTMLSpanElement>(null);
  const dusk = useRef<HTMLSpanElement>(null);
  const glow = useRef<HTMLSpanElement>(null);
  const sparkNo = useRef(0);
  const helloDue = useRef(false);
  const helloAt = useRef(-HELLO_ROOM_MS);
  const flight = useRef<CompanionFlight | null>(null);
  const homeRef = useRef(home);
  const liveRef = useRef(false);
  const gaze = useRef<{ at: number; x: number; y: number } | null>(null);
  const glint = useRef<Animation | null>(null);
  const [size, setSize] = useState(0);
  const [placed, setPlaced] = useState(false);
  const [flapping, setFlapping] = useState(true);
  const [mood, setMood] = useState<CompanionMood>('happy');
  const [trail, setTrail] = useState<Trail | null>(null);
  const [pill, setPill] = useState<{ key: number; pick: boolean; bottom: number } | null>(null);
  const [errand, setErrand] = useState(false);
  const [waving, setWaving] = useState(false);
  const [prop, setProp] = useState<PropName | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [lights, setLights] = useState(false);
  const [glowing, setGlowing] = useState(false);
  const [sparks, setSparks] = useState<Spark[]>([]);
  const [onScreen, setOnScreen] = useState(true);
  const reduceMotion = !!useReducedMotion();
  const covered = useRiveInteractionPause((s) => s.covers > 0);
  const idle = useRiveIdlePause((s) => s.idle);
  const live = placed && !reduceMotion && !idle && (!covered || alwaysPlay) && (onScreen || errand);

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
      left: half - (rect?.left ?? 0) / zoomOf(el),
      right: (document.documentElement.clientWidth - (rect?.left ?? 0)) / zoomOf(el) - half,
      top: -height,
    };
  }, []);

  const local = useCallback((x: number, y: number): Point => {
    const rect = host.current?.getBoundingClientRect();
    const zoom = zoomOf(host.current);
    return { x: (x - (rect?.left ?? 0)) / zoom, y: (y - (rect?.top ?? 0)) / zoom };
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
    const drawn = size * DETAIL;
    fly.current.style.zIndex = front ? '10' : '-1';
    fly.current.style.transform = `translate3d(${pos.x - drawn / 2}px, ${pos.y - drawn * BODY_Y}px, 0) scale(${depth / DETAIL})`;
    body.current.style.transform = `scale(${1 + squash * 0.14}, ${1 - squash * 0.2})`;
    turn.current.style.transform = `rotate(${tilt * now.turn + now.lean + now.roll}deg)`;
    turn.current.style.setProperty('--look', String(coarse(-now.turn)));
    turn.current.style.setProperty('--look-y', String(coarse(now.lookUp)));
    setFlapping(now.flapping);
    setMood(now.mood);
    setWaving(now.waving);
    setProp(now.prop);
    setFlipped(now.flipped);
    fly.current.style.opacity = now.veil < 1 ? String(now.veil) : '';
    if (glow.current) {
      glow.current.style.opacity = now.bright ? String(now.bright) : '';
      glow.current.toggleAttribute('data-bright', now.bright > 0);
    }
  }, [size]);

  const coverRoom = useCallback(() => {
    const room = host.current?.closest('[data-fly-hero]')?.getBoundingClientRect();
    if (!room || !dusk.current) return;
    const from = local(0, Math.min(0, room.top));
    const to = local(document.documentElement.clientWidth, room.bottom + (homeRef.current ? 10 : 56));
    Object.assign(dusk.current.style, {
      left: `${from.x}px`, top: `${from.y}px`, width: `${to.x - from.x}px`, height: `${to.y - from.y}px`,
    });
  }, [local]);

  useEffect(() => {
    if (!size) return;
    let known = { x: NaN, at: 0, y: null as number | null };
    const world = {
      size,
      stage,
      surface: (x: number) => {
        const now = performance.now();
        if (pageMoving() && Math.abs(known.x - x) < 1 && now - known.at < MOVING_SURFACE_MS) return known.y;
        const rect = host.current?.getBoundingClientRect();
        const zoom = zoomOf(host.current);
        const top = rect && frogRef.current?.topAt(rect.left + x * zoom);
        known = { x, at: now, y: rect && typeof top === 'number' ? (top - rect.top) / zoom : null };
        return known.y;
      },
      calm: () =>
        document.documentElement.hasAttribute(ROOM_DARK_ATTRIBUTE) ||
        (useFrogodoroStore.getState().timerActive && useFrogodoroStore.getState().isRunning),
      talking: () => !!host.current?.parentElement?.querySelector('.frog-bubble'),
      ready: () => homeRef.current?.ready !== false,
      free: () => !isScreenBusy() && !useFrogodoroStore.getState().timerActive,
      gaze: () => (gaze.current && performance.now() - gaze.current.at < GAZE_MS ? gaze.current : null),
      emote: (name: FrogEmote) => { frogRef.current?.fireEmote(name); },
      spark: (kind: CompanionSpark, at: Point) => {
        const spark = { key: ++sparkNo.current, kind, ...at, scale: flight.current?.depth ?? 1, flip: !!flight.current?.flipped };
        setSparks((list) => [...list.slice(-3), spark]);
      },
      lights: (on: boolean) => {
        if (on) coverRoom();
        setLights(on);
        setGlowing(false);
      },
      dim: (on: boolean) => {
        if (on) coverRoom();
        setGlowing(on);
      },
      expected: () => helloDue.current,
    };
    const mine = new CompanionFlight(world);
    flight.current = mine;
    if (!reduceMotion) {
      let frame = 0;
      const since = performance.now();
      const rest = () => {
        const seen = world.surface(world.stage().x) !== null || performance.now() - since > SETTLE_BY_MS;
        if (!seen || !world.ready() || homeRef.current?.catching) {
          frame = requestAnimationFrame(rest);
          return;
        }
        mine.rest(perchOf(who));
        paint();
        setPlaced(true);
      };
      if (hasArrived(who)) rest();
      else {
        paint();
        setPlaced(true);
      }
      return () => {
        cancelAnimationFrame(frame);
        if (hasArrived(who)) rememberPerch(who, mine.perch);
        setPlaced(false);
      };
    }
    const settle = () => {
      flight.current?.settle();
      paint();
    };
    settle();
    setPlaced(true);
    const timer = window.setInterval(settle, 1500);
    return () => window.clearInterval(timer);
  }, [size, stage, who, frogRef, reduceMotion, paint, local, coverRoom]);

  useEffect(() => {
    if (!live || !size) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      flight.current?.step((now - last) / 1000);
      if (homeRef.current?.ready !== false) markArrived(who);
      last = now;
      paint();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, size, who, paint]);

  const openPill = useCallback(() => {
    const bar = [...document.querySelectorAll<HTMLElement>('[data-fly-hero-card]')].find((el) => el.offsetWidth);
    const roomy = stage().floor + PILL_ROOM;
    const bottom = bar ? Math.min(roomy, local(0, bar.getBoundingClientRect().top).y - PILL_GAP) : roomy;
    setPill({ key: Date.now(), pick: (homeRef.current?.goals?.().length ?? 0) > 1, bottom });
  }, [stage, local]);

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

  const draw = useCallback((shape: Shape, after?: () => void) => {
    const now = flight.current;
    if (!now) return null;
    const { x, head, floor, unit } = stage();
    const scale = unit * 0.0061;
    const rect = host.current?.getBoundingClientRect();
    const zoom = zoomOf(host.current);
    const top = shape.onHead && rect ? frogRef.current?.topAt(rect.left + x * zoom) : null;
    const lift = rect && typeof top === 'number' ? Math.min(0, (top - rect.top) / zoom - head) : 0;
    const base = floor - unit * 0.08 + lift;
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', shape.around);
    const length = path.getTotalLength();
    const key = performance.now();
    setTrail({ shape, key, scale, left: x - 220 * scale, top: base - 211 * scale });
    coverRoom();
    frogRef.current?.fireEmote(shape.emote);
    return now.trick({
      seconds: shape.seconds,
      at: (progress) => {
        const point = path.getPointAtLength(progress * length);
        return { x: x + (point.x - 220) * scale, y: base + (point.y - 211) * scale - size * TAIL };
      },
    }, () => {
      setGlowing(false);
      after?.();
    });
  }, [frogRef, stage, size, coverRoom]);

  const perform = useCallback((shape: Shape, after?: () => void) => {
    const script = draw(shape, after);
    if (!script) return;
    flight.current?.play(script);
    setGlowing(true);
  }, [draw]);

  const catching = !!home?.catching;
  const cleared = !!home?.cleared;
  const wasCatching = useRef(false);
  const clearedBefore = useRef(cleared);
  useEffect(() => {
    if (catching === wasCatching.current) return;
    wasCatching.current = catching;
    if (catching) {
      clearedBefore.current = cleared;
      setPill(null);
      endErrand();
      homeRef.current?.onMouth(false);
    }
    flight.current?.startle(catching);
    if (catching || !cleared || clearedBefore.current || reduceMotion) return;
    const timer = window.setInterval(() => {
      if (!liveRef.current || pageMoving() || host.current?.parentElement?.querySelector('.frog-bubble')) return;
      window.clearInterval(timer);
      perform(shapes.star);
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
  const nameRef = useRef(name);
  useEffect(() => { nameRef.current = name; });
  useEffect(() => {
    if (!ready || reduceMotion || !size) return;
    watchAbsence();
    let stop = () => {};
    let poll = 0;
    const greetUser = () => {
      if (!owesHello()) {
        markGreeted();
        return;
      }
      helloDue.current = true;
      const seen = lastSeen();
      stop();
      stop = whenScreenIsFree(() => {
        window.clearInterval(poll);
        poll = window.setInterval(() => {
          const now = flight.current;
          const act = homeRef.current;
          if (!now || !act || act.catching || !liveRef.current || pageMoving() || isScreenBusy()) return;
          if (useFrogodoroStore.getState().timerActive) return;
          if (host.current?.parentElement?.querySelector('.frog-bubble')) return;
          window.clearInterval(poll);
          markGreeted();
          helloDue.current = false;
          helloAt.current = performance.now();
          const newDay = new Date(seen).toDateString() !== new Date().toDateString();
          const missed = !!seen && Date.now() - seen > MISSED_AFTER_MS;
          const name = missed ? 'visit' : nextOpening({ away: Date.now() - seen, newDay });
          const drawn = name === 'hi' ? draw(hi) : null;
          now.play(now.open(drawn ?? (name as Exclude<typeof name, 'hi'>), () => {
            if (missed) homeRef.current?.onSay(`${nameRef.current} missed you.\nMe too!`);
          }));
          setGlowing(!!drawn);
        }, HELLO_CHECK_MS);
      }, { initialDelayMs: HELLO_DELAY_MS });
    };
    const seenChange = () => {
      if (!document.hidden) {
        greetUser();
        return;
      }
      stop();
      window.clearInterval(poll);
    };
    greetUser();
    document.addEventListener('visibilitychange', seenChange);
    return () => {
      stop();
      window.clearInterval(poll);
      document.removeEventListener('visibilitychange', seenChange);
    };
  }, [ready, reduceMotion, size, draw]);

  useEffect(() => {
    if (!live) return;
    const look = (event: PointerEvent) => {
      gaze.current = { at: performance.now(), ...local(event.clientX, event.clientY) };
    };
    document.addEventListener('pointermove', look, { passive: true });
    document.addEventListener('pointerdown', look, { passive: true });
    return () => {
      document.removeEventListener('pointermove', look);
      document.removeEventListener('pointerdown', look);
    };
  }, [live, local]);

  useEffect(() => {
    if (!ready || !live) return;
    const since = Date.now();
    const patience = 45_000 + Math.random() * 60_000;
    const timer = window.setInterval(() => {
      const now = flight.current;
      const act = homeRef.current;
      if (!now || !act || Date.now() - since < patience || helloDue.current ||
        performance.now() - helloAt.current < HELLO_ROOM_MS || act.catching || pageMoving() || isScreenBusy()) return;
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
    const turnNo = readNumber(ROUTINE_KEY) % ROUTINE.length;
    const act = ROUTINE[turnNo];
    writeNumber(ROUTINE_KEY, turnNo + 1);
    hapticSelect();
    playPop((turnNo % 4) + 2);
    endErrand();
    const menu = home ? openPill : undefined;
    setPill(null);
    if (reduceMotion) {
      frogRef.current?.fireEmote('shape' in act ? shapes[act.shape].emote : 'loveShy');
      menu?.();
      return;
    }
    if ('shape' in act) {
      perform(shapes[act.shape], menu);
      return;
    }
    const now = flight.current;
    now?.play(now.perform(act.stunt, () => menu?.()));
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


  return (
    <div ref={host} className="pointer-events-none absolute inset-0">
      <span ref={dusk} aria-hidden className={styles.dusk} data-on={lights ? 'show' : glowing ? 'soft' : undefined} />
      {trail && (
        <LightTrail key={trail.key} className={styles.trail} d={trail.shape.around} tint={trail.shape.tint} view={POND}
          style={{ left: trail.left, top: trail.top + POND.y * trail.scale, width: POND.w * trail.scale }}
          progress={() => flight.current?.trailing ?? -1}
          onGone={() => setTrail((shown) => (shown?.key === trail.key ? null : shown))} />
      )}
      <div ref={fly} className={styles.fly} data-placed={placed || undefined} data-lights={lights || undefined} style={{ width: size * DETAIL, height: size * DETAIL }}>
        <span ref={glow} aria-hidden className={styles.glow} />
        <span aria-hidden className={styles.beams} />
        <span ref={body} className={styles.body}>
          <span ref={turn} className={styles.turn}>
            {prop === 'puff' && <CompanionProp name="puff" flip={false} />}
            {size > 0 && <Firefly size={size * DETAIL} mood={mood} waving={waving} holding={prop === 'puff'} flapping={flapping && !reduceMotion} paused={!live} />}
            {prop === 'plane' && <CompanionProp name="plane" flip={flipped} />}
          </span>
        </span>
        <button type="button" className={styles.touch} onClick={greet} aria-label={`${name}, your firefly. Ask for a trick`} />
      </div>
      {sparks.map((spark) => (
        <CompanionSparkle key={spark.key} kind={spark.kind} x={spark.x} y={spark.y} unit={size} scale={spark.scale} flip={spark.flip}
          onDone={() => setSparks((list) => list.filter((one) => one.key !== spark.key))} />
      ))}
      <AnimatePresence>
        {pill && home && (
          <motion.div
            key="pill"
            className={styles.pill}
            style={{ top: pill.bottom, x: '-50%' }}
            initial={{ opacity: 0, y: reduceMotion ? 0 : -8, scale: reduceMotion ? 1 : 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.14 } }}
            transition={{ type: 'spring', stiffness: 480, damping: 30 }}
          >
            <button type="button" className={styles.name} onClick={() => { hapticSelect(); setPill(null); onRename(); }}
              aria-label={named ? `Rename ${name}` : 'Name your firefly'}>
              <span>{named ? name : 'Name your firefly'}</span>
              <Pencil size={14} strokeWidth={3} aria-hidden />
            </button>
            {pill.pick && (
              <button type="button" className={styles.ask} onClick={pickGoal}>
                <GoalLight />
                Find my next goal
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function GoalLight() {
  return (
    <svg aria-hidden width="26" height="26" viewBox="0 0 26 26" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="13" cy="14" r="8.5" fill="#fffbe0" stroke="#402c11" strokeWidth="2.4" />
      <path d="M9.3 14.2l2.7 2.8 5-5.8" stroke="#3f8a35" strokeWidth="3" />
      <path d="M13 1.4v1.6M3.4 5l1.2 1.2M22.6 5l-1.2 1.2" stroke="#402c11" strokeWidth="2.4" />
    </svg>
  );
}
