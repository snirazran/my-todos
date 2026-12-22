'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Frog, { FROG_ARTBOARD, type FrogHandle, type WardrobeSlot } from '@/components/ui/frog';
import { hapticError, hapticImpact, hapticSuccess, hapticTick } from '@/lib/haptics';
import { playComboChime, playFlyLand, playMiss, playSuccess, playTaskAdd, playThwip, playTick } from '@/lib/catchSounds';
import { HOP, TICK_MS, createHop, thornY, type HopEnd, type HopEvent, type HopStats } from '@/lib/thornHop';
import {
  TONGUE_BACK, TONGUE_OUT, drawFly, drawParticles, drawTongue, flapPuff, loadFlyArt, looseLeaf,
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
type Layout = {
  scale: number; left: number; top: number; width: number; height: number; sceneTop: number; sceneHeight: number;
};

const FROG_WIDTH = 68;
const FROG_HEIGHT = FROG_WIDTH * FROG_ARTBOARD.height / FROG_ARTBOARD.width;
const RIM = -2.75;
const FROG_TOP = RIM - FROG_HEIGHT * 106.5 / FROG_ARTBOARD.height;
const MOUTH_DROP = -15;
const LOBBY_ZOOM = 2.7;
const LOBBY_Y = 318;
const SHORE = .885;
const FLAP_DOWN = 75;
const FLAP_UP = 260;
const HIT_FREEZE = 120;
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
    stretch: 0, stretchSpeed: 0, tilt: 0, particles: [] as Particle[], tongue: null as Tongue | null,
    freeze: 0, cause: 'thorn' as HopEnd, ended: 0, flapped: -999, turn: 0,
  };
}

export function HopArena({ seed, round, active, resting, sound, best, rivals, indices, onScore, onEnd }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const leftWing = useRef<HTMLDivElement>(null);
  const rightWing = useRef<HTMLDivElement>(null);
  const zoom = useRef(LOBBY_ZOOM);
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

    function react(s: NonNullable<typeof scene.current>, events: HopEvent[], before: number) {
      const { hop } = s.game;
      const { sound: loud, rivals: others, best: mark } = live.current;
      let cheer = false;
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
          if (loud) playFlyLand((hop.trees - 1) % 8);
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
          const beat = 760;
          s.from.x = s.body.x = hop.x;
          s.body.y = (live.current.active ? hop.y : LOBBY_Y) + (reduced.matches ? 0 : Math.cos(s.clock / beat * Math.PI * 2) * 5);
          if (!reduced.matches && s.clock - s.flapped >= beat) s.flapped = Math.floor(s.clock / beat) * beat;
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
          s.from.tilt = hop.tilt;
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
        s.tilt = s.from.tilt + (hop.tilt - s.from.tilt) * part;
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
      const wide = (1 - s.stretch * .35) * zoom.current, tall = (1 + s.stretch) * zoom.current;
      zoom.current += ((live.current.active ? 1 : LOBBY_ZOOM) - zoom.current) * Math.min(1, dt / 95);
      hero.current!.style.transform = 'translate3d(' + (left + x * scale).toFixed(2) + 'px,' + (top + y * scale).toFixed(2)
        + 'px,0) rotate(' + s.tilt.toFixed(4) + 'rad) scale(' + wide.toFixed(4) + ',' + tall.toFixed(4) + ')';

      const flying = s.mode === 'play' || s.mode === 'hit';
      s.turn += ((flying ? hop.dir : 0) - s.turn) * Math.min(1, dt / 55);
      const wall = hop.dir > 0 ? HOP.width - HOP.trunk - x : x - HOP.trunk;
      const tuck = flying ? Math.max(0, Math.min(1, (112 - wall) / 44)) : 0;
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

  const unit = layout?.scale ?? 1;
  const vars = {
    '--u': unit + 'px', '--gutter': (layout?.left ?? 0) + 'px', '--stage-top': (layout?.top ?? 0) + 'px',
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
        {(['left', 'right'] as const).map((side, index) => (
          <div key={side} className={styles.tree} data-side={side} aria-hidden>
            <span className={styles.trunk} />
            {Array.from({ length: HOP.slots }, (_, slot) => (
              <span key={slot} className={styles.thorn} data-on={thorns[index].includes(slot)} data-flip={slot % 2 === 1}
                style={{ top: (layout?.top ?? 0) + thornY(slot) * unit }} />
            ))}
          </div>
        ))}
        <div ref={hero} className={styles.hero}>
          <div ref={leftWing} className={styles.wing} />
          <div ref={rightWing} className={styles.wing} />
          <div className={styles.frog} style={{ top: FROG_TOP * unit, width: FROG_WIDTH * unit, height: FROG_HEIGHT * unit, marginLeft: -FROG_WIDTH * unit / 2 }}>
            {layout && <Frog ref={frog} width={Math.round(FROG_WIDTH * unit)} height={Math.round(FROG_HEIGHT * unit)}
              indices={indices} visualOffsetY={0} ignoreIdlePause pokeable={false} oversample={active ? 1.25 : LOBBY_ZOOM} />}
          </div>
          <span className={styles.shellBoat} />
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
