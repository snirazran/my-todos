'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Frog, { FROG_ARTBOARD, type FrogHandle, type WardrobeSlot } from '@/components/ui/frog';
import { hapticError, hapticImpact, hapticSuccess, hapticTick } from '@/lib/haptics';
import { playComboChime, playFlyLand, playMiss, playSuccess, playTaskAdd, playThwip, playTick } from '@/lib/catchSounds';
import { HOP, SLOT, TICK_MS, createHop, type HopEnd, type HopEvent, type HopStats } from '@/lib/thornHop';
import {
  TONGUE_BACK, TONGUE_OUT, drawFly, drawPad, drawParticles, drawTongue, kickPuff, loadFlyArt,
  sparkle, splash, treeBurst, type FlyArt, type Particle, type Tongue,
} from './hopPainter';
import { SKIES, skyAt } from './skies';
import styles from './ThornHop.module.css';

export type Goal = { score: number; label: string };

type Props = {
  seed: number;
  round: number;
  active: boolean;
  resting: boolean;
  sound: boolean;
  best: number;
  rivals: Goal[];
  indices?: Partial<Record<WardrobeSlot, number>>;
  onScore: (score: number) => void;
  onEnd: (stats: HopStats, taps: number[]) => void;
};

type Mode = 'ready' | 'play' | 'hit' | 'fall' | 'float';
type Layout = { scale: number; left: number; top: number; width: number; height: number };

const FROG_WIDTH = 82;
const FROG_HEIGHT = FROG_WIDTH * FROG_ARTBOARD.height / FROG_ARTBOARD.width;
const FROG_CENTER = { x: .5, y: 91.7 / FROG_ARTBOARD.height };
const MOUTH_DROP = -7;
const HIT_FREEZE = 120;
const CARD_DELAY = 520;
const TOP_SPACE = 62;
const BOTTOM_SPACE = 18;

const freshThorns = (): [number[], number[]] => [[], []];

function newScene(seed: number) {
  const game = createHop(seed);
  return {
    game, taps: [] as number[], mode: 'ready' as Mode, clock: 0, bank: 0, tapped: false, paused: false,
    from: { x: game.hop.x, y: game.hop.y }, body: { x: game.hop.x, y: game.hop.y, vx: 0, vy: 0, spin: 0, turn: 0 },
    stretch: 0, stretchSpeed: 0, tilt: 0, particles: [] as Particle[], tongue: null as Tongue | null,
    freeze: 0, cause: 'thorn' as HopEnd, step: 0, wet: false, ended: 0,
  };
}

export function HopArena({ seed, round, active, resting, sound, best, rivals, indices, onScore, onEnd }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frogBox = useRef<HTMLDivElement>(null);
  const frog = useRef<FrogHandle>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [score, setScore] = useState(0);
  const [thorns, setThorns] = useState(freshThorns);
  const [sky, setSky] = useState(0);
  const [toast, setToast] = useState<{ id: number; text: string; tone: 'plain' | 'gold' } | null>(null);
  const [mode, setMode] = useState<Mode>('ready');
  const [paused, setPaused] = useState(false);
  const scene = useRef<ReturnType<typeof newScene> | null>(null);
  const live = useRef({ sound, best, rivals, onScore, onEnd, active });

  useEffect(() => {
    live.current = { sound, best, rivals, onScore, onEnd, active };
  });

  useEffect(() => {
    scene.current = newScene(seed);
    setScore(0);
    setThorns(freshThorns());
    setSky(0);
    setToast(null);
    setMode('ready');
    setPaused(false);
  }, [seed, round]);

  useEffect(() => {
    const box = root.current!;
    const measure = () => {
      const width = box.clientWidth, height = box.clientHeight;
      const inset = getComputedStyle(probe.current!);
      const above = TOP_SPACE + parseFloat(inset.paddingTop), below = BOTTOM_SPACE + parseFloat(inset.paddingBottom);
      const scale = Math.min(width / HOP.width, (height - above - below) / HOP.height, 1.6);
      setLayout({
        scale, width, height,
        left: (width - HOP.width * scale) / 2,
        top: above + Math.max(0, height - above - below - HOP.height * scale) * .55,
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

    function react(s: NonNullable<typeof scene.current>, events: HopEvent[], before: number) {
      const { hop } = s.game;
      const { sound: loud, rivals: others, best: mark } = live.current;
      let cheer = false;
      for (const event of events) {
        if (event.type === 'kick') {
          s.stretch = -.2;
          s.stretchSpeed = 5.5;
          s.particles.push(...kickPuff(hop.x, hop.y, hop.dir));
          if (loud) playTick();
          hapticTick();
        } else if (event.type === 'tree') {
          s.stretch = .24;
          s.stretchSpeed = 0;
          s.particles.push(...treeBurst(-hop.dir, hop.y));
          if (loud) playFlyLand((hop.trees - 1) % 8);
          hapticTick();
          setThorns(sides => hop.dir > 0 ? [[], hop.thorns] : [hop.thorns, []]);
          if (event.close) {
            s.particles.push({
              kind: 'text', x: hop.x + hop.dir * 34, y: hop.y - 30, vx: 0, vy: -46, age: 0, life: 720,
              size: 17, spin: 0, color: '#ffffff', label: 'Phew!',
            });
          }
        } else if (event.type === 'fly') {
          const { fly } = event;
          s.tongue = { x: fly.x, y: fly.y, age: 0, gold: fly.gold };
          frog.current?.openMouth?.();
          frog.current?.openMouthIn?.(0);
          s.particles.push(...sparkle(fly.x, fly.y, fly.gold), {
            kind: 'text', x: fly.x, y: fly.y - 16, vx: 0, vy: -52, age: 0, life: 700,
            size: fly.gold ? 30 : 22, spin: 0, color: fly.gold ? '#ffe066' : '#ffffff', label: fly.gold ? '+3' : '+1',
          });
          if (loud) {
            playThwip();
            playComboChime(fly.gold ? 5 : 1);
          }
          if (fly.gold) hapticImpact();
          else hapticTick();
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
          if (loud) playMiss();
          hapticError();
          setMode('hit');
        }
      }
      if (hop.score === before) return;
      setScore(hop.score);
      live.current.onScore(hop.score);
      const passed = others.filter(rival => before <= rival.score && hop.score > rival.score).at(-1);
      const horizon = skyAt(hop.score);
      if (skyAt(before) !== horizon) {
        setSky(horizon);
        say(SKIES[horizon].name);
        cheer = true;
      }
      if (passed) {
        say(passed.label, 'gold');
        cheer = true;
      }
      if (mark > 0 && before <= mark && hop.score > mark) {
        say('New best today!', 'gold');
        cheer = true;
      }
      if (cheer) {
        if (loud) playSuccess();
        hapticSuccess();
      }
    }

    function advance(s: NonNullable<typeof scene.current>, dt: number) {
      const { game } = s;
      const { hop } = game;
      if (s.mode === 'ready') {
        if (!s.tapped) {
          s.from.x = s.body.x = hop.x;
          s.body.y = hop.y + (reduced.matches ? 0 : Math.sin(s.clock / 420) * 5);
          return;
        }
        s.mode = 'play';
        s.bank = TICK_MS;
        setMode('play');
        setThorns([[], hop.thorns]);
      }
      if (s.mode === 'play') {
        if (s.taps.length) s.bank += dt;
        while (s.bank >= TICK_MS && !hop.over) {
          s.bank -= TICK_MS;
          s.from.x = hop.x;
          s.from.y = hop.y;
          const tap = s.tapped;
          s.tapped = false;
          if (tap) s.taps.push(hop.tick);
          const before = hop.score;
          const events = game.step(tap);
          if (events.length) react(s, events, before);
        }
        const part = Math.min(1, s.bank / TICK_MS);
        s.body.x = s.from.x + (hop.x - s.from.x) * part;
        s.body.y = s.from.y + (hop.y - s.from.y) * part;
        const lean = Math.max(-.3, Math.min(.42, hop.vy / 1500)) * hop.dir;
        s.tilt += (lean - s.tilt) * Math.min(1, dt / 70);
        return;
      }
      if (s.mode === 'hit') {
        s.freeze -= dt;
        if (s.freeze > 0) return;
        s.mode = 'fall';
        setMode('fall');
      }
      const { body } = s;
      const step = dt / 1000;
      if (s.mode === 'fall') {
        body.vy += HOP.gravity * step;
        body.x = Math.max(HOP.trunk + 24, Math.min(HOP.width - HOP.trunk - 24, body.x + body.vx * step));
        body.y += body.vy * step;
        body.turn += body.spin * step;
        if (body.y >= HOP.water + 6) {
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
        const rest = HOP.water + 2 + (reduced.matches ? 0 : Math.sin(s.clock / 460) * 2.4);
        body.vy += ((rest - body.y) * 62 - body.vy * 7) * step;
        body.y += body.vy * step;
        body.turn += -body.turn * Math.min(1, dt / 180);
      }
      s.tilt = body.turn;
    }

    function paint(s: NonNullable<typeof scene.current>, dt: number) {
      const { scale, left, top } = layout!;
      const { hop } = s.game;
      const { x, y } = s.body;
      const steps = Math.max(1, Math.ceil(dt / 8));
      for (let i = 0; i < steps; i++) {
        const h = dt / steps / 1000;
        s.stretchSpeed += (-s.stretch * 420 - s.stretchSpeed * 21) * h;
        s.stretch += s.stretchSpeed * h;
      }
      const wide = 1 - s.stretch * .75, tall = 1 + s.stretch;
      const box = frogBox.current!;
      box.style.transform = 'translate3d(' + (left + (x - FROG_WIDTH * FROG_CENTER.x) * scale).toFixed(2) + 'px,'
        + (top + y * scale - FROG_HEIGHT * scale * FROG_CENTER.y).toFixed(2) + 'px,0) rotate(' + s.tilt.toFixed(4)
        + 'rad) scale(' + wide.toFixed(4) + ',' + tall.toFixed(4) + ')';

      ctx.setTransform(density, 0, 0, density, 0, 0);
      ctx.clearRect(0, 0, layout!.width, layout!.height);
      ctx.translate(left, top);
      ctx.scale(scale, scale);
      if (s.mode === 'ready') drawPad(ctx, x, y + 19, 74);
      const { fly } = hop;
      const age = hop.tick - fly.from;
      if (s.mode === 'play' && age >= 0 && !(fly.gold && age > HOP.goldTicks - 80 && age % 14 < 5)) {
        const pop = Math.min(1, age / 10);
        const sway = reduced.matches ? 0 : 1;
        drawFly(ctx, art, fly.x + Math.sin(s.clock / 310) * 3 * sway, fly.y + Math.cos(s.clock / 240) * 3.4 * sway,
          (fly.gold ? 38 : 33) * (1.7 - .7 * pop) * pop, s.clock, fly.gold, Math.sin(s.clock / 310) * .12 * sway);
      }
      if (s.tongue) {
        s.tongue.age += dt;
        if (s.tongue.age >= TONGUE_OUT + TONGUE_BACK) {
          s.tongue = null;
          frog.current?.closeMouthIn?.(0);
        } else drawTongue(ctx, art, s.tongue, x, y + MOUTH_DROP);
      }
      drawParticles(ctx, s.particles, dt, font);
    }

    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      const dt = Math.min(64, Math.max(0, now - last));
      last = now;
      const s = scene.current;
      if (!s || s.paused || !live.current.active) return;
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

  const unit = layout?.scale ?? 1;
  const gutter = layout ? layout.left : 0;
  return (
    <div ref={root} className={styles.arena} data-sky={SKIES[sky].id} data-mode={mode}
      style={{ '--u': unit + 'px', '--gutter': gutter + 'px', '--stage-top': (layout?.top ?? 0) + 'px' } as React.CSSProperties}
      role="application" aria-label="Thorn Hop. Tap or press space to hop.">
      <div ref={probe} className={styles.probe} aria-hidden />
      <svg aria-hidden width="0" height="0" className="absolute">
        <linearGradient id="thorn-tip" gradientUnits="userSpaceOnUse" x1="0" x2="21" y1="0" y2="0">
          <stop offset=".3" stopColor="#fff3d6" /><stop offset=".85" stopColor="#f0526b" />
        </linearGradient>
      </svg>
      <div className={styles.world} data-shake={mode === 'hit'}>
        {SKIES.map((item, index) => (
          <span key={item.id} aria-hidden className={styles.backdrop} data-on={index <= sky}
            style={{ backgroundImage: index <= sky + 1 ? 'url(/thorn-hop/' + item.id + '.webp)' : undefined }} />
        ))}
        <strong key={score} data-score className={'font-display ' + styles.score} data-idle={mode === 'ready'} aria-live="off">{score}</strong>
        {(['left', 'right'] as const).map((side, index) => (
          <div key={side} className={styles.tree} data-side={side} aria-hidden>
            <span className={styles.trunk} />
            {Array.from({ length: HOP.slots }, (_, slot) => (
              <svg key={slot} viewBox="0 0 24 46" className={styles.thorn} data-on={thorns[index].includes(slot)}
                style={{ top: (HOP.top + slot * SLOT) * unit, height: SLOT * unit, width: 24 * unit }}>
                <g stroke="#2b2333" strokeWidth="2.4" strokeLinejoin="round" fill="url(#thorn-tip)">
                  <path d="M-5 -1Q4 1 9 5Q3 8 -5 10Z" />
                  <path d="M-5 36Q3 38 9 42Q4 45 -5 47Z" />
                  <path d="M-5 7Q9 11 21.500 23Q9 34 -5 39Z" />
                </g>
                <path d="M1 13Q6 15 10 19" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
              </svg>
            ))}
          </div>
        ))}
        <span className={styles.canopy} aria-hidden />
        <span className={styles.bramble} aria-hidden />
        <div ref={frogBox} className={styles.hopper} style={{ width: FROG_WIDTH * unit, height: FROG_HEIGHT * unit }}>
          {layout && <Frog ref={frog} width={Math.round(FROG_WIDTH * unit)} height={Math.round(FROG_HEIGHT * unit)}
            indices={indices} visualOffsetY={0} ignoreIdlePause pokeable={false} paused={!active} oversample={1.25} />}
        </div>
        <span className={styles.water} aria-hidden><i /><i /></span>
        <canvas ref={canvas} className={styles.canvas} aria-hidden />
      </div>
      {toast && <b key={toast.id} role="status" data-tone={toast.tone} className={'font-display ' + styles.toast}>{toast.text}</b>}
      {active && !resting && (mode === 'ready' || paused) && (
        <p className={styles.hint}>
          <svg viewBox="0 0 44 52" aria-hidden><path d="M15 25V9a5 5 0 0 1 10 0v13l10 3q5 1 4 7l-2 10q-1 7-8 7H21q-4 0-7-4L6 33q-2-4 1-6 4-2 8 4Z" fill="#fff" stroke="#223a2a" strokeWidth="3.4" strokeLinejoin="round" /></svg>
          {paused ? 'Tap to continue' : 'Tap to hop'}
        </p>
      )}
    </div>
  );
}

