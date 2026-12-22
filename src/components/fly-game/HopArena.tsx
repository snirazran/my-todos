'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Frog, { FROG_ARTBOARD, type FrogHandle, type WardrobeSlot } from '@/components/ui/frog';
import { hapticError, hapticImpact, hapticSuccess, hapticTick } from '@/lib/haptics';
import {
  playBoxShake, playComboChime, playFlyLand, playGolden, playGulp, playMiss, playPop, playSlurp, playSuccess, playTaskAdd, playThwip, playTick,
} from '@/lib/catchSounds';
import { fieldSize, placeOf, rankText, type Target } from '@/lib/flyRace';
import type { FlyRung } from '@/lib/flyChallenge';
import { FLY_POINTS, HOP, TICK_MS, TREE_POINTS, createHop, thornY, type HopEnd, type HopEvent, type HopStats } from '@/lib/thornHop';
import {
  bubbleBurst, drawFlag, drawFly, drawParticles, drawZone, flapPuff, loadFlyArt, looseLeaf,
  sparkle, splash, treeBurst, type FlyArt, type Particle,
} from './hopPainter';
import { BACK, GRAB, GULP, HOME, OUT, SHUT_AT, drawTongue, type Tongue } from './hopTongue';
import { measureSeat, type Seat } from './bubbleFit';
import { SKIES, skyAt } from './skies';
import styles from './ThornHop.module.css';

type Props = {
  seed: number;
  round: number;
  active: boolean;
  resting: boolean;
  sound: boolean;
  targets: Target[];
  ladder: FlyRung[];
  indices?: Partial<Record<WardrobeSlot, number>>;
  onScore: (score: number) => void;
  onEnd: (stats: HopStats, taps: number[]) => void;
};

type Mode = 'ready' | 'play' | 'hit' | 'fall' | 'float';
type Layout = {
  scale: number; left: number; top: number; width: number; height: number; sceneTop: number; sceneHeight: number;
};

const FROG_WIDTH = 68 * HOP.hero;
const FROG_HEIGHT = FROG_WIDTH * FROG_ARTBOARD.height / FROG_ARTBOARD.width;
const RIM = -2.75 * HOP.hero;
const FROG_TOP = RIM - FROG_HEIGHT * 106.5 / FROG_ARTBOARD.height;
const MOUTH = { x: FROG_WIDTH * .5 / FROG_ARTBOARD.width, y: FROG_TOP + FROG_HEIGHT * 80 / FROG_ARTBOARD.height };
const NOTICE = 36;
const MOUTH_OPEN_MS = 90;
const SLOW = { normal: { rate: .3, ms: 70 }, gold: { rate: .2, ms: 130 } };
const LOBBY_ZOOM = 2.35;
const LOBBY_Y = 318;
const SHORE = .885;
const FULL: Seat = { size: 1, drop: 0 };
const DRESSING = [0, 150, 400, 900];
const FLAP_DOWN = 75;
const FLAP_UP = 260;
const HIT_FREEZE = 210;
const CARD_DELAY = 520;
const TOP_SPACE = 62;
const BOTTOM_SPACE = 18;

const freshThorns = (): [number[], number[]] => [[], []];

function wingAngle(since: number, vy: number) {
  const rest = -6 + Math.max(-10, Math.min(34, vy / 12));
  if (since < FLAP_DOWN) return 30 - 88 * Math.sin(since / FLAP_DOWN * Math.PI / 2);
  if (since > FLAP_DOWN + FLAP_UP) return rest;
  const back = (since - FLAP_DOWN) / FLAP_UP;
  return -58 + (rest + 58) * (1 - (1 - back) ** 3);
}

function newScene(seed: number) {
  const game = createHop(seed);
  return {
    game, taps: [] as number[], mode: 'ready' as Mode, clock: 0, bank: 0, tapped: false, paused: false,
    from: { x: game.hop.x, y: game.hop.y, tilt: 0 }, body: { x: game.hop.x, y: game.hop.y, vx: 0, vy: 0, spin: 0, turn: 0 },
    seen: { x: game.hop.x, y: game.hop.y }, stretch: 0, stretchSpeed: 0, tilt: 0, particles: [] as Particle[], tongue: null as Tongue | null,
    freeze: 0, cause: 'thorn' as HopEnd, ended: 0, flapped: -999, turn: 0,
    points: 0, slow: 0, slowRate: 1, lean: 0, leanSpeed: 0, puff: 0, puffSpeed: 0, gaping: false,
  };
}

export function HopArena({ seed, round, active, resting, sound, targets, ladder, indices, onScore, onEnd }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const leftWing = useRef<HTMLDivElement>(null);
  const rightWing = useRef<HTMLDivElement>(null);
  const crew = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const rider = useRef<HTMLDivElement>(null);
  const seat = useRef({ ...FULL });
  const fitted = useRef(FULL);
  const frogBox = useRef<HTMLDivElement>(null);
  const zoom = useRef(LOBBY_ZOOM);
  const frog = useRef<FrogHandle>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [score, setScore] = useState(0);
  const [thorns, setThorns] = useState(freshThorns);
  const [struck, setStruck] = useState<{ side: number; slot: number } | null>(null);
  const [sky, setSky] = useState(0);
  const [toast, setToast] = useState<{ id: number; text: string; tone: 'plain' | 'gold' } | null>(null);
  const [mode, setMode] = useState<Mode>('ready');
  const [paused, setPaused] = useState(false);
  const scene = useRef<ReturnType<typeof newScene> | null>(null);
  const live = useRef({ sound, targets, onScore, onEnd, active });

  useEffect(() => {
    live.current = { sound, targets, onScore, onEnd, active };
  });

  useEffect(() => {
    scene.current = newScene(seed);
    setScore(0);
    setThorns(freshThorns());
    setStruck(null);
    setSky(0);
    setToast(null);
    setMode('ready');
    setPaused(false);
  }, [seed, round]);

  const fitting = useRef<number[]>([]);
  const fitFrog = useCallback(() => {
    fitting.current.forEach(clearTimeout);
    fitting.current = DRESSING.map(delay => window.setTimeout(() => {
      const canvas = frogBox.current?.querySelector('canvas') ?? null;
      fitted.current = measureSeat(canvas, { width: FROG_WIDTH, height: FROG_HEIGHT, top: FROG_TOP, rim: RIM }) ?? fitted.current;
    }, delay));
  }, []);

  const look = [indices?.skin, indices?.hat, indices?.body, indices?.hand_item].join();
  useEffect(() => {
    fitFrog();
    return () => fitting.current.forEach(clearTimeout);
  }, [look, fitFrog]);

  useEffect(() => {
    if (active) setThorns([[], scene.current!.game.hop.thorns]);
  }, [active, seed, round]);

  useEffect(() => {
    const box = root.current!;
    const measure = () => {
      const width = box.clientWidth, height = box.clientHeight;
      const inset = getComputedStyle(probe.current!);
      const above = TOP_SPACE + parseFloat(inset.paddingTop), below = BOTTOM_SPACE + parseFloat(inset.paddingBottom);
      const scale = Math.min(width / HOP.width, (height - above - below) / HOP.height, 1.6);
      const top = above + Math.max(0, height - above - below - HOP.height * scale) * .55;
      const shore = top + HOP.water * scale;
      const sceneHeight = Math.max(shore / SHORE, (height - shore) / (1 - SHORE));
      setLayout({
        scale, width, height, top, sceneHeight,
        left: (width - HOP.width * scale) / 2,
        sceneTop: shore - sceneHeight * SHORE,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!layout) return;
    const surface = canvas.current!;
    const density = Math.min(2.5, window.devicePixelRatio || 1);
    surface.width = Math.round(layout.width * density);
    surface.height = Math.round(layout.height * density);
    const ctx = surface.getContext('2d')!;
    const font = getComputedStyle(root.current!.querySelector('[data-score]')!).fontFamily;
    const art: FlyArt = loadFlyArt();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, last = performance.now(), toastId = 0;

    const say = (text: string, tone: 'plain' | 'gold' = 'plain') => setToast({ id: ++toastId, text, tone });

    type Scene = NonNullable<typeof scene.current>;

    const swayOf = (s: Scene, near: number) => reduced.matches ? { x: 0, y: 0, tilt: 0 } : {
      x: Math.sin(s.clock / 310) * 3 + Math.sin(s.clock / 19) * near,
      y: Math.cos(s.clock / 240) * 3.4,
      tilt: Math.sin(s.clock / 310) * .12,
    };

    function reward(s: Scene, tongue: Tongue) {
      s.particles.push({
        kind: 'text', x: s.body.x, y: s.body.y - 58, vx: 0, vy: -46, age: 0, life: 720,
        size: tongue.gold ? 36 : 29, spin: 0, color: tongue.gold ? '#ffe066' : '#ffffff', label: '+' + tongue.points,
      });
      gain(s, tongue.points);
    }

    function gain(s: Scene, points: number) {
      const { sound: loud, targets: marks } = live.current;
      const before = s.points;
      s.points += points;
      setScore(s.points);
      live.current.onScore(s.points);
      const passed = marks.filter(mark => before <= mark.score && s.points > mark.score).at(-1);
      const horizon = skyAt(s.points);
      if (skyAt(before) !== horizon) {
        setSky(horizon);
        say(SKIES[horizon].name);
      }
      if (passed) say(passed.passed, 'gold');
      if (!passed && skyAt(before) === horizon) return;
      if (loud) playSuccess();
      hapticSuccess();
    }

    function lick(s: Scene, tongue: Tongue, dt: number) {
      const { sound: loud } = live.current;
      const calm = reduced.matches;
      tongue.age += dt;
      if (tongue.stage === 0 && tongue.age >= OUT) {
        tongue.stage = 1;
        if (loud) playPop(Math.min(7, s.game.hop.flies - 1));
        hapticImpact();
        s.particles.push(...sparkle(tongue.x, tongue.y, tongue.gold), {
          kind: 'burst', x: tongue.x, y: tongue.y, vx: 0, vy: 0, age: 0, life: 260,
          size: tongue.gold ? 30 : 24, spin: Math.random(), color: tongue.gold ? '#ffe066' : '#ffffff',
        });
        if (!calm) {
          const { rate, ms } = tongue.gold ? SLOW.gold : SLOW.normal;
          s.slow = ms;
          s.slowRate = rate;
          s.leanSpeed += (tongue.x > s.body.x ? 1 : -1) * 2.6;
        }
      }
      if (tongue.stage === 1 && tongue.age >= OUT + GRAB) {
        tongue.stage = 2;
        if (loud) playSlurp(BACK / 1000);
      }
      if (tongue.stage === 2 && tongue.age >= HOME) {
        tongue.stage = 3;
        s.puffSpeed += tongue.gold ? 7.6 : 6;
        if (loud && tongue.gold) {
          playGolden();
        } else if (loud) {
          playGulp();
          playComboChime(1);
        }
        hapticTick();
        reward(s, tongue);
      }
      const left = HOME - tongue.age;
      if (tongue.age < OUT + GRAB) frog.current?.openMouthIn?.(0);
      else if (left > 0) frog.current?.closeMouthIn?.(left);
      else frog.current?.shutMouthIn?.(left + GULP * SHUT_AT);
      if (tongue.age >= HOME + GULP) s.tongue = null;
    }

    function react(s: Scene, events: HopEvent[]) {
      const { hop } = s.game;
      const { sound: loud } = live.current;
      for (const event of events) {
        if (event.type === 'kick') {
          s.stretch = -.14;
          s.stretchSpeed = 4;
          s.flapped = s.clock;
          s.particles.push(...flapPuff(hop.x, hop.y, hop.dir));
          if (s.taps.length % 3 === 0) s.particles.push(looseLeaf(hop.x, hop.y, hop.dir));
          if (loud) playTick();
          hapticTick();
        } else if (event.type === 'tree') {
          s.stretch = .18;
          s.stretchSpeed = 0;
          s.particles.push(...treeBurst(-hop.dir, hop.y));
          if (loud) {
            playBoxShake();
            playFlyLand((hop.trees - 1) % 8);
          }
          gain(s, TREE_POINTS);
          hapticTick();
          setThorns(sides => hop.dir > 0 ? [[], hop.thorns] : [hop.thorns, []]);
          if (event.close) {
            s.particles.push({
              kind: 'text', x: hop.x + hop.dir * 40, y: hop.y - 48, vx: 0, vy: -40, age: 0, life: 720,
              size: 17, spin: 0, color: '#ffffff', label: 'Phew!',
            });
          }
        } else if (event.type === 'fly') {
          const { fly } = event;
          const sway = swayOf(s, 1);
          if (s.tongue && s.tongue.stage < 3) reward(s, s.tongue);
          s.tongue = {
            x: fly.x + sway.x, y: fly.y + sway.y, age: 0, gold: fly.gold, stage: 0,
            points: fly.gold ? FLY_POINTS.gold : FLY_POINTS.normal,
          };
          if (!s.gaping) frog.current?.openMouth?.();
          s.gaping = false;
          s.puffSpeed -= 2.4;
          if (loud) playThwip({ duration: OUT / 1000, reach: .5 });
          hapticTick();
        } else {
          s.mode = 'hit';
          s.cause = event.cause;
          s.freeze = event.cause === 'water' ? 0 : HIT_FREEZE;
          s.ended = s.clock;
          Object.assign(s.body, {
            x: hop.x, y: hop.y, turn: s.tilt,
            vx: event.cause === 'thorn' ? -hop.dir * 120 : hop.dir * 40,
            vy: event.cause === 'thorn' ? -250 : event.cause === 'vine' ? 60 : hop.vy,
            spin: event.cause === 'water' ? 0 : -hop.dir * 7,
          });
          s.particles.push(...bubbleBurst(hop.x, hop.y, event.at));
          if (event.slot !== null) setStruck({ side: hop.dir > 0 ? 1 : 0, slot: event.slot });
          if (loud) playPop();
          hapticError();
          setMode('hit');
        }
      }
    }

    function advance(s: Scene, dt: number) {
      const { game } = s;
      const { hop } = game;
      if (s.mode === 'ready') {
        if (!s.tapped) {
          const beat = 760;
          s.from.x = s.body.x = hop.x;
          s.body.y = (live.current.active ? hop.y : LOBBY_Y) + (reduced.matches ? 0 : Math.cos(s.clock / beat * Math.PI * 2) * 5);
          if (!reduced.matches && s.clock - s.flapped >= beat) s.flapped = Math.floor(s.clock / beat) * beat;
          return;
        }
        s.mode = 'play';
        s.bank = TICK_MS;
        setMode('play');
      }
      if (s.mode === 'play') {
        if (s.taps.length) s.bank += s.slow > 0 ? dt * s.slowRate : dt;
        s.slow = Math.max(0, s.slow - dt);
        while (s.bank >= TICK_MS && !hop.over) {
          s.bank -= TICK_MS;
          s.from.x = hop.x;
          s.from.y = hop.y;
          s.from.tilt = hop.tilt;
          const tap = s.tapped;
          s.tapped = false;
          if (tap) s.taps.push(hop.tick);
          const events = game.step(tap);
          if (events.length) react(s, events);
        }
        const part = Math.min(1, s.bank / TICK_MS);
        s.body.x = s.from.x + (hop.x - s.from.x) * part;
        s.body.y = s.from.y + (hop.y - s.from.y) * part;
        s.tilt = s.from.tilt + (hop.tilt - s.from.tilt) * part;
        return;
      }
      if (s.mode === 'hit') {
        s.freeze -= dt;
        if (s.freeze > 0) return;
        s.mode = 'fall';
        if (live.current.sound) playMiss();
        setMode('fall');
      }
      const { body } = s;
      const step = dt / 1000;
      if (s.mode === 'fall') {
        body.vy += HOP.gravity * step;
        body.x = Math.max(HOP.trunk + 28, Math.min(HOP.width - HOP.trunk - 28, body.x + body.vx * step));
        body.y += body.vy * step;
        body.turn += body.spin * step;
        if (body.y >= HOP.water - 8) {
          s.mode = 'float';
          setMode('float');
          s.particles.push(...splash(body.x));
          body.vy = Math.min(body.vy, 420);
          body.turn = Math.atan2(Math.sin(body.turn), Math.cos(body.turn));
          if (live.current.sound) playTaskAdd();
          hapticImpact();
          frog.current?.fireEmote('dizzy');
        }
      } else {
        const rest = HOP.water - 12 + (reduced.matches ? 0 : Math.sin(s.clock / 460) * 2.4);
        body.vy += ((rest - body.y) * 62 - body.vy * 7) * step;
        body.y += body.vy * step;
        body.turn += -body.turn * Math.min(1, dt / 180);
      }
      s.tilt = body.turn;
    }

    function paint(s: Scene, dt: number) {
      const { scale, left, top } = layout!;
      const { hop } = s.game;
      const { x, y } = s.body;
      const steps = Math.max(1, Math.ceil(dt / 8));
      for (let i = 0; i < steps; i++) {
        const h = dt / steps / 1000;
        s.stretchSpeed += (-s.stretch * 420 - s.stretchSpeed * 21) * h;
        s.stretch += s.stretchSpeed * h;
        s.leanSpeed += (-s.lean * 380 - s.leanSpeed * 22) * h;
        s.lean += s.leanSpeed * h;
        s.puffSpeed += (-s.puff * 460 - s.puffSpeed * 19) * h;
        s.puff += s.puffSpeed * h;
      }
      const wide = (1 - s.stretch * .35) * zoom.current, tall = (1 + s.stretch) * zoom.current;
      zoom.current += ((live.current.active ? 1 : LOBBY_ZOOM) - zoom.current) * Math.min(1, dt / 95);
      hero.current!.style.transform = 'translate3d(' + (left + x * scale).toFixed(2) + 'px,' + (top + y * scale).toFixed(2)
        + 'px,0) rotate(' + s.tilt.toFixed(4) + 'rad)';
      crew.current!.style.transform = 'scale(' + wide.toFixed(4) + ',' + tall.toFixed(4) + ')';
      bubble.current!.style.transform = 'scale(' + (zoom.current * (1 + s.puff * .3)).toFixed(4) + ')';

      const goal = s.mode === 'fall' || s.mode === 'float' ? FULL : fitted.current;
      const settle = Math.min(1, dt / 70);
      seat.current.size += (goal.size - seat.current.size) * settle;
      seat.current.drop += (goal.drop - seat.current.drop) * settle;
      const { size: fit, drop } = seat.current;
      rider.current!.style.transform = 'translateY(' + (drop * scale).toFixed(2) + 'px) scale(' + fit.toFixed(4) + ')';

      const flying = s.mode === 'play' || s.mode === 'hit';
      s.turn += ((flying ? hop.dir : 0) - s.turn) * Math.min(1, dt / 55);
      const wall = hop.dir > 0 ? HOP.width - HOP.trunk - x : x - HOP.trunk;
      const tuck = flying ? Math.max(0, Math.min(1, (134 - wall) / 36)) : 0;
      const limp = s.mode === 'fall' ? 24 + Math.sin(s.clock / 38) * 14 : s.mode === 'float' ? -22 : null;
      const angle = limp ?? wingAngle(s.clock - s.flapped, s.mode === 'play' ? hop.vy : 0);
      for (const [side, wing] of [[-1, leftWing.current!], [1, rightWing.current!]] as const) {
        const lead = Math.max(0, s.turn * side);
        const size = 1 - lead * tuck * .9, width = size * (1 - lead * .4);
        wing.style.transform = 'scale(' + (-side * width).toFixed(3) + ',' + size.toFixed(3) + ') rotate(' + angle.toFixed(2) + 'deg)';
      }

      ctx.setTransform(density, 0, 0, density, 0, 0);
      ctx.clearRect(0, 0, layout!.width, layout!.height);
      ctx.translate(left, top);
      ctx.scale(scale, scale);
      const { fly } = hop;
      const age = hop.tick - fly.from;
      if (s.mode === 'play' && hop.trees >= fly.tree) {
        const far = Math.hypot(fly.x - x, fly.y - y);
        const near = Math.max(0, Math.min(1, 1 - (far - HOP.reach) / 90));
        const pop = Math.min(1, age / 10);
        const sway = swayOf(s, near);
        const leaving = fly.gold && age > HOP.goldTicks - 80 && age % 14 < 5;
        if (!s.tongue && !s.gaping && far < HOP.reach + NOTICE) {
          s.gaping = true;
          frog.current?.openMouth?.();
        } else if (s.gaping) {
          if (far > HOP.reach + NOTICE * 1.6) {
            s.gaping = false;
            frog.current?.closeMouthIn?.(0);
          } else frog.current?.openMouthIn?.(MOUTH_OPEN_MS * near);
        }
        drawZone(ctx, fly.x, fly.y, near, s.clock, fly.gold, pop);
        if (!leaving) {
          drawFly(ctx, art, fly.x + sway.x, fly.y + sway.y, (fly.gold ? 38 : 33) * (1.7 - .7 * pop) * pop, s.clock, fly.gold, sway.tilt);
        }
        const worth = s.points + (s.tongue && s.tongue.stage < 3 ? s.tongue.points : 0);
        const prize = worth + (fly.gold ? FLY_POINTS.gold : FLY_POINTS.normal);
        const mark = live.current.targets.filter(item => worth <= item.score && prize > item.score).at(-1);
        if (mark) drawFlag(ctx, fly.x, fly.y, mark.flag, font, pop * Math.max(0, Math.min(1, 2.2 - near * 3)));
      }

      const room = flying ? Math.max(.2, Math.min(1, (wall - 44) / 50)) : 1;
      const lean = s.lean * room, puff = s.puff * room;
      const wideFrog = 1 + puff, tallFrog = 1 - puff * .8;
      frogBox.current!.style.transform = 'rotate(' + lean.toFixed(4) + 'rad) scale(' + wideFrog.toFixed(4) + ',' + tallFrog.toFixed(4) + ')';
      if (s.tongue) {
        if (s.tongue.stage > 0) {
          s.tongue.x += x - s.seen.x;
          s.tongue.y += y - s.seen.y;
        }
        lick(s, s.tongue, dt);
        if (s.tongue) {
          const mx = MOUTH.x * wideFrog, my = (MOUTH.y - RIM) * tallFrog;
          const cos = Math.cos(lean), sin = Math.sin(lean);
          const mouth = { x: (mx * cos - my * sin) * fit * wide, y: (drop + (RIM + mx * sin + my * cos) * fit) * tall };
          const dx = s.tongue.x - x, dy = s.tongue.y - y;
          const back = Math.cos(s.tilt), turn = Math.sin(s.tilt);
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(s.tilt);
          drawTongue(ctx, art, s.tongue, mouth, { x: dx * back + dy * turn, y: dy * back - dx * turn }, fit);
          ctx.restore();
        }
      }
      s.seen = { x, y };
      drawParticles(ctx, s.particles, dt, font);
    }

    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      const dt = Math.min(64, Math.max(0, now - last));
      last = now;
      const s = scene.current;
      if (!s || s.paused) return;
      s.clock += dt;
      advance(s, dt);
      paint(s, dt);
      if (s.ended && s.clock - s.ended > CARD_DELAY) {
        s.ended = 0;
        live.current.onEnd(s.game.stats(), s.taps);
      }
    }
    frame = requestAnimationFrame(draw);

    const hide = () => {
      const s = scene.current;
      if (document.hidden && s?.mode === 'play') {
        s.paused = true;
        setPaused(true);
      }
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [layout]);

  useEffect(() => {
    if (!active || resting) return;
    const box = root.current!;
    const tap = () => {
      const s = scene.current;
      if (!s || (s.mode !== 'ready' && s.mode !== 'play')) return;
      if (s.paused) {
        s.paused = false;
        flushSync(() => setPaused(false));
      }
      s.tapped = true;
    };
    const press = (event: globalThis.PointerEvent) => {
      if (event.button !== 0) return;
      event.preventDefault();
      tap();
    };
    const key = (event: KeyboardEvent) => {
      if (event.repeat || !['Space', 'ArrowUp', 'KeyW'].includes(event.code)) return;
      if (event.target instanceof HTMLElement && event.target.closest('input')) return;
      event.preventDefault();
      if (event.target instanceof HTMLElement) event.target.blur();
      tap();
    };
    box.addEventListener('pointerdown', press);
    window.addEventListener('keydown', key);
    return () => {
      box.removeEventListener('pointerdown', press);
      window.removeEventListener('keydown', key);
    };
  }, [active, resting]);

  const crowd = useMemo(() => fieldSize(ladder), [ladder]);
  const place = placeOf(ladder, score);
  const [climb, setClimb] = useState({ score: 0, place: 0, by: 0 });
  if (climb.score !== score || climb.place !== place) {
    setClimb({ score, place, by: score > climb.score ? climb.place - place : 0 });
  }
  const climbed = climb.by;

  const unit = layout?.scale ?? 1;
  const vars = {
    '--u': unit + 'px', '--h': unit * HOP.hero + 'px', '--gutter': (layout?.left ?? 0) + 'px', '--stage-top': (layout?.top ?? 0) + 'px',
    '--scene-top': (layout?.sceneTop ?? 0) + 'px', '--scene-height': (layout?.sceneHeight ?? 0) + 'px',
  } as React.CSSProperties;
  const scenery = SKIES.map((item, index) => (
    <i key={item.id} data-on={index <= sky} style={{ backgroundImage: index <= sky + 1 ? 'url(/thorn-hop/' + item.id + '.webp)' : undefined }} />
  ));
  return (
    <div ref={root} className={styles.arena} data-sky={SKIES[sky].id} data-mode={mode} data-lobby={!active} style={vars}
      role="application" aria-label="Thorn Hop. Tap or press space to flap.">
      <div ref={probe} className={styles.probe} aria-hidden />
      <div className={styles.world} data-shake={mode === 'hit'}>
        <div className={styles.scenery} aria-hidden>{scenery}</div>
        <strong key={score} data-score className={'font-display ' + styles.score} data-idle={mode === 'ready'} aria-live="off">{score}</strong>
        {crowd > 0 && (
          <p className={'font-display ' + styles.place} data-idle={mode === 'ready'} aria-hidden>
            <span key={place}>{rankText(place)}</span>{climbed > 0 && <i key={'up' + score}>▲{climbed.toLocaleString('en-US')}</i>}
          </p>
        )}
        {(['left', 'right'] as const).map((side, index) => (
          <div key={side} className={styles.tree} data-side={side} aria-hidden>
            <span className={styles.trunk} />
            {Array.from({ length: HOP.slots }, (_, slot) => (
              <span key={slot} className={styles.thorn} data-on={thorns[index].includes(slot)} data-hit={struck?.side === index && struck.slot === slot}
                style={{ top: (layout?.top ?? 0) + thornY(slot) * unit }} />
            ))}
          </div>
        ))}
        <div ref={hero} className={styles.hero}>
          <div ref={crew} className={styles.crew}>
            <div ref={leftWing} className={styles.wing} />
            <div ref={rightWing} className={styles.wing} />
            <div ref={rider} className={styles.crew}>
              <div ref={frogBox} className={styles.frog} style={{ top: FROG_TOP * unit, width: FROG_WIDTH * unit, height: FROG_HEIGHT * unit, marginLeft: -FROG_WIDTH * unit / 2, transformOrigin: '50% ' + (RIM - FROG_TOP) * unit + 'px' }}>
                {layout && <Frog ref={frog} width={Math.round(FROG_WIDTH * unit)} height={Math.round(FROG_HEIGHT * unit)}
                  indices={indices} visualOffsetY={0} ignoreIdlePause pokeable={false} onDressed={fitFrog} oversample={active ? 1.25 : LOBBY_ZOOM} />}
              </div>
              <span className={styles.shellBoat} />
            </div>
          </div>
          <span ref={bubble} className={styles.bubble} />
        </div>
        <span className={styles.vine} aria-hidden />
        <div className={styles.water} aria-hidden>
          <div>{scenery}</div>
          <span /><span />
        </div>
        <canvas ref={canvas} className={styles.canvas} aria-hidden />
      </div>
      {toast && <b key={toast.id} role="status" data-tone={toast.tone} className={'font-display ' + styles.toast}>{toast.text}</b>}
      {active && !resting && (mode === 'ready' || paused) && (
        <p className={'font-display ' + styles.hint}>
          <svg viewBox="0 0 44 52" aria-hidden><path d="M15 25V9a5 5 0 0 1 10 0v13l10 3q5 1 4 7l-2 10q-1 7-8 7H21q-4 0-7-4L6 33q-2-4 1-6 4-2 8 4Z" fill="#fffbea" stroke="#16382a" strokeWidth="3.6" strokeLinejoin="round" /></svg>
          {paused ? 'Tap to continue' : 'Tap to flap'}
        </p>
      )}
    </div>
  );
}
