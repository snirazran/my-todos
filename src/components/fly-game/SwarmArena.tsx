'use client';

import { useEffect, useRef, useState, type RefObject, type PointerEvent } from 'react';
import { Flame, Trophy } from 'lucide-react';
import { FROG_ARTBOARD, type FrogHandle } from '@/components/ui/frog';
import { hapticCelebrate, hapticError, hapticImpact, hapticTick } from '@/lib/haptics';
import { playCelebrate, playComboChime, playFlyLand, playGulp, playMiss, playThwip, playTick } from '@/lib/catchSounds';
import { FLY_GAME_DURATION_MS, type FlyGameStats } from '@/lib/flyGame';
import {
  BOOST_MS, COMBO_STEP, COUNTDOWN_MS, MAX_SWEEP, POINTS, SWEEP_MS,
  SWARM_PHASES, replaySwarm, type SwarmFly,
} from '@/lib/flyChallenge';
import { type Run, saveLocal } from './flyClient';
import { crossedTargets, flyPositions, mouthAnchor, tongueShape, type Point, type Target } from './flight';
import { FlySprite, flyLabels } from './FlySprite';
import styles from './FlyCatchGame.module.css';

type Props = {
  run: Run;
  storageKey: string;
  frog: RefObject<FrogHandle | null>;
  sound: boolean;
  target: number;
  onFinish: (stats: FlyGameStats) => void;
};

type Pop = Point & { id: number; label: string; tone: 'gold' | 'red' | 'mint' };
type Stroke = { pointer: number; point: Point; hits: number };
type Cast = {
  stroke: Stroke;
  started: number;
  released: number;
  caught: { node: HTMLButtonElement; at: number; pos: Point }[];
};

const SNAP_OUT = 58;
const SNAP_BACK = 155;

function fieldPoint(field: HTMLElement, x: number, y: number) {
  const bounds = field.getBoundingClientRect();
  return { x: x - bounds.left, y: y - bounds.top };
}

function hideCast(svg: SVGSVGElement, cast: Cast) {
  svg.style.opacity = '0';
  for (const { node } of cast.caught) node.style.opacity = '0';
}

function drawCast(svg: SVGSVGElement, cast: Cast, frog: FrogHandle, now: number, reduced: boolean) {
  const elapsed = now - cast.started;
  const back = Math.max(0, (now - cast.released) / (reduced ? 65 : SNAP_BACK));
  if (back >= 1) {
    hideCast(svg, cast);
    frog.closeMouthIn?.(0);
    return false;
  }
  const out = 1 - (1 - Math.min(1, elapsed / SNAP_OUT)) ** 3;
  const reach = reduced ? 1 : out * (1 - back ** 1.8);
  const from = mouthAnchor(frog.getBoxRect(), svg.getBoundingClientRect(), FROG_ARTBOARD);
  const { contour, shine, tx, ty } = tongueShape(from, cast.stroke.point, reach);
  const body = svg.children[0], light = svg.children[1], tip = svg.children[2];
  body.setAttribute('d', contour);
  body.setAttribute('stroke-width', String(from.scale));
  light.setAttribute('d', shine);
  light.setAttribute('stroke-width', String(from.scale * .86));
  tip.setAttribute('transform', 'translate(' + tx + ' ' + ty + ') scale(' + from.scale + ')');
  svg.style.opacity = reach < .04 ? '0' : '1';
  for (let i = 0; i < cast.caught.length; i++) {
    const { node, at, pos } = cast.caught[i];
    const travel = Math.min(1, (now - at) / 75) * out;
    const size = (1 - .45 * travel) * (1 - back ** 2);
    const x = pos.x + (tx - pos.x) * travel + (i % 2 ? -1 : 1) * i * 7 * travel * size;
    const y = pos.y + (ty - pos.y) * travel + i * 19 * travel * size;
    node.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + size + ') rotate(' + (25 + i * 24) * travel + 'deg)';
    node.style.opacity = String(1 - back ** 3);
  }
  return true;
}

export function SwarmArena({ run, storageKey, frog, sound, target, onFinish }: Props) {
  const [game] = useState(() => replaySwarm(run.seed, run.events)!);
  const [flies, setFlies] = useState<SwarmFly[]>([]);
  const [hud, setHud] = useState({ ...game.stats });
  const [seconds, setSeconds] = useState(30);
  const [count, setCount] = useState(3);
  const [pops, setPops] = useState<Pop[]>([]);
  const [keyboard, setKeyboard] = useState(false);
  const [hot, setHot] = useState(false);
  const [callout, setCallout] = useState('');
  const field = useRef<HTMLDivElement>(null);
  const buttons = useRef(new Map<number, HTMLButtonElement>());
  const dial = useRef<SVGCircleElement>(null);
  const powerBar = useRef<HTMLDivElement>(null);
  const tongue = useRef<SVGSVGElement>(null);
  const positions = useRef<Target[]>([]);
  const stroke = useRef<Stroke | null>(null);
  const finish = useRef(onFinish);
  const audio = useRef(sound);
  const done = useRef(false);
  const reduced = useRef(false);
  const cast = useRef<Cast | null>(null);
  const labelTimer = useRef(0);
  const sweepTimer = useRef(0);
  const popId = useRef(0);
  const keyTime = useRef(-Infinity);

  useEffect(() => {
    finish.current = onFinish;
    audio.current = sound;
  }, [onFinish, sound]);

  function announce(label: string) {
    setCallout(label);
    window.clearTimeout(labelTimer.current);
    labelTimer.current = window.setTimeout(() => setCallout(''), 950);
  }

  useEffect(() => {
    const root = field.current!;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width = root.clientWidth, height = root.clientHeight;
    const resize = new ResizeObserver(() => {
      width = root.clientWidth;
      height = root.clientHeight;
    });
    resize.observe(root);
    let frame = 0, next = 0, lastCount = -1, lastSecond = 30;
    let active: SwarmFly[] = [];
    function tick() {
      const t = Date.now() - run.startsAt;
      if (done.current) return;
      if (t >= FLY_GAME_DURATION_MS) {
        done.current = true;
        if (audio.current) playCelebrate();
        hapticCelebrate();
        finish.current({ ...game.stats });
        return;
      }
      frame = requestAnimationFrame(tick);
      const remaining = Math.min(3, Math.max(0, Math.ceil(-t / (COUNTDOWN_MS / 3))));
      if (lastCount !== remaining) {
        lastCount = remaining;
        setCount(remaining);
        if (audio.current) {
          if (remaining) playTick();
          else playComboChime(1);
        }
        hapticTick();
        if (!remaining && t < 250) announce('Swipe the trio!');
      }
      if (remaining) return;
      if (cast.current && tongue.current && frog.current &&
          !drawCast(tongue.current, cast.current, frog.current, performance.now(), reduce.matches)) {
        cast.current = null;
      }
      const s = Math.ceil((FLY_GAME_DURATION_MS - t) / 1000);
      if (lastSecond !== s) {
        setSeconds(s);
        lastSecond = s;
        if (s === 20 || s === 10) {
          announce(s === 20 ? 'Here they come!' : 'Gold rush!');
          hapticImpact();
          if (audio.current) playComboChime(3);
        } else if (s <= 5 && audio.current) playTick();
      }
      if (dial.current) dial.current.style.strokeDashoffset = String(t / FLY_GAME_DURATION_MS);
      const boost = Math.max(0, game.power.until - t);
      if (powerBar.current) powerBar.current.style.transform = 'scaleX(' + (boost / BOOST_MS) + ')';
      if (root.dataset.boost !== String(!!boost)) {
        root.dataset.boost = String(!!boost);
        setHot(!!boost);
      }
      if (game.swarm[next]?.start <= t || active.some(f => t >= f.end)) {
        const start = next;
        while (next < game.swarm.length && game.swarm[next].start <= t) next++;
        active = active.concat(game.swarm.slice(start, next)).filter(f => t < f.end);
        setFlies(active);
      }
      reduced.current = reduce.matches;
      positions.current = flyPositions(active, t, width, height, reduce.matches);
      for (const { fly, x, y, tilt } of positions.current) {
        const button = buttons.current.get(fly.id);
        if (!button || game.caught.has(fly.id)) continue;
        button.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) rotate(' + tilt + 'deg)';
        button.style.opacity = t > fly.end - 140 ? '0.72' : '1';
      }
    }
    tick();
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(labelTimer.current);
      window.clearTimeout(sweepTimer.current);
      resize.disconnect();
    };
  }, [game, run, frog]);

  function reel() {
    const current = stroke.current;
    if (!current) return;
    stroke.current = null;
    window.clearTimeout(sweepTimer.current);
    if (cast.current) cast.current.released = Math.max(performance.now(), cast.current.started + SNAP_OUT + 20);
  }

  function extend(pointer: number, point: Point) {
    const t = Date.now() - run.startsAt;
    if (t < 0 || t >= FLY_GAME_DURATION_MS || done.current) return;
    if (cast.current) hideCast(tongue.current!, cast.current);
    stroke.current = { pointer, point, hits: 0 };
    cast.current = { stroke: stroke.current, started: performance.now(), released: Infinity, caught: [] };
    if (sound) playThwip();
    frog.current?.openMouth?.();
    frog.current?.openMouthIn?.(0);
    sweepTimer.current = window.setTimeout(() => {
      if (stroke.current?.hits === 0) hit(stroke.current.point);
      reel();
    }, SWEEP_MS);
  }

  function hit(pos: Point, fly?: SwarmFly, keyboardChain = false) {
    const current = stroke.current;
    if (!current || done.current) return;
    const t = Date.now() - run.startsAt;
    const event = { t, id: fly?.id ?? null, sweep: current.hits > 0 || keyboardChain };
    const previous = game.stats.score;
    const wasHot = game.power.until > t;
    if (!game.tap(event)) return;
    current.hits++;
    run.events.push(event);
    if (run.mode === 'daily') saveLocal(storageKey, run);
    const stats = game.stats;
    setHud({ ...stats });
    const loss = !fly || fly.kind === 'trap';
    const charged = !wasHot && game.power.until > t;
    const delta = stats.score - previous;
    const multiple = game.power.sweep > 1;
    if (loss) {
      if (sound) playMiss();
      if (fly) hapticError();
      else hapticTick();
    } else {
      if (sound) {
        playFlyLand(multiple ? game.power.sweep : stats.combo % COMBO_STEP, charged);
        if (charged) playComboChime(COMBO_STEP);
        else if (fly.kind === 'gold') playGulp(stats.combo, true);
      }
      if (charged || fly.kind === 'gold' || multiple) hapticImpact();
      else hapticTick();
      if (charged) announce('Double points!');
      else if (stats.catches === 3 && t < 1100) announce('Triple catch!');
      else if (game.power.sweep === MAX_SWEEP) announce('Perfect sweep!');
      else if (target && previous <= target && stats.score > target) announce('Ahead!');
    }
    const id = ++popId.current;
    setPops(list => [...list.slice(-6), {
      id, x: Math.min(field.current!.clientWidth - 32, Math.max(32, pos.x)), y: Math.max(32, pos.y),
      label: delta > 0 ? '+' + delta : String(delta || (fly ? 'Trap!' : 'Miss')),
      tone: loss ? 'red' : charged || wasHot || fly.kind === 'gold' ? 'gold' : 'mint',
    }]);
    if (fly) {
      const button = buttons.current.get(fly.id);
      if (button) button.style.opacity = '0';
      if (button && !reduced.current && !loss) {
        cast.current?.caught.push({ node: button, at: performance.now(), pos });
      }
    }
    if (loss || game.power.sweep >= MAX_SWEEP) reel();
  }

  function sweep(e: PointerEvent<HTMLDivElement>) {
    const current = stroke.current;
    if (current?.pointer !== e.pointerId) return;
    const point = fieldPoint(e.currentTarget, e.clientX, e.clientY);
    const from = current.point;
    current.point = point;
    const radius = Math.min(35, e.currentTarget.clientHeight / 5.8);
    const touches = crossedTargets(from, point, positions.current, radius);
    for (const { target: pos } of touches) {
      if (!stroke.current) break;
      if (!game.caught.has(pos.fly.id)) hit(pos, pos.fly);
    }
  }

  function keyCatch(cell: number) {
    if (stroke.current) return;
    const pos = positions.current.find(p => p.fly.cell === cell && !game.caught.has(p.fly.id));
    if (!pos) return;
    const t = Date.now() - run.startsAt;
    const chain = t - keyTime.current <= SWEEP_MS && game.power.sweep > 0 && game.power.sweep < MAX_SWEEP;
    if (!chain) keyTime.current = t;
    extend(-1, pos);
    hit(pos, pos.fly, chain);
    reel();
  }

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key === 'Tab' || /^[1-9]$/.test(event.key)) setKeyboard(true);
      if (/^[1-9]$/.test(event.key)) keyCatch(Number(event.key) - 1);
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  });

  const phase = SWARM_PHASES[seconds > 20 ? 0 : seconds > 10 ? 1 : 2];
  return (
    <div className={styles.arena} data-hot={hot} data-rush={seconds <= 10}>
      <div className={styles.hud}>
        <div className={styles.points}>
          <span>{run.mode === 'daily' ? 'Daily' : 'Practice'}</span>
          <strong className="font-display" key={hud.score}>{hud.score}</strong>
        </div>
        <div className={styles.meter} data-urgent={seconds <= 5} role="timer" aria-label={seconds + ' seconds'}>
          <svg viewBox="0 0 72 72" aria-hidden>
            <circle cx="36" cy="36" r="31" fill="#162549" stroke="#122246" strokeWidth="10" />
            <circle cx="36" cy="36" r="31" fill="none" stroke="#41517c" strokeWidth="5" />
            <circle ref={dial} cx="36" cy="36" r="31" fill="none" stroke="currentColor" strokeWidth="5" pathLength="1" strokeDasharray="1" strokeLinecap="round" />
          </svg>
          <strong className="font-display" key={seconds}>{seconds}</strong>
        </div>
        <div className={styles.comboCount}>
          <span>Combo</span>
          <strong className="font-display" key={hud.combo}>{hud.combo}×</strong>
        </div>
      </div>
      <div className={styles.power} aria-label={hot ? 'Double points' : game.power.charge + ' of 5 catches to double points'}>
        <Flame size={22} strokeWidth={2.3} />
        <div>
          {Array.from({ length: COMBO_STEP }, (_, i) => <i key={i} data-on={i < game.power.charge} />)}
          <div ref={powerBar} />
        </div>
        <b className="font-display">2×</b>
      </div>
      <div ref={field} className={styles.field}
        aria-label="Tap or swipe through flies. Use number keys 1 through 9 for keyboard play."
        onPointerDown={e => {
          if (e.button !== 0 || stroke.current || count) return;
          e.preventDefault();
          setKeyboard(false);
          e.currentTarget.setPointerCapture(e.pointerId);
          extend(e.pointerId, fieldPoint(e.currentTarget, e.clientX, e.clientY));
          sweep(e);
        }}
        onPointerMove={sweep}
        onPointerUp={e => {
          if (stroke.current?.pointer !== e.pointerId) return;
          sweep(e);
          if (stroke.current?.hits === 0) hit(stroke.current.point);
          reel();
        }}
        onLostPointerCapture={e => { if (stroke.current?.pointer === e.pointerId) reel(); }}
        onContextMenu={e => e.preventDefault()}>
        {flies.map(f => {
          const caught = game.caught.has(f.id);
          return (
            <button type="button" data-game-fly={caught ? undefined : f.kind} key={f.id}
              ref={el => { if (el) buttons.current.set(f.id, el); else buttons.current.delete(f.id); }}
              aria-label={flyLabels[f.kind] + ' ' + POINTS[f.kind] + ' points, key ' + (f.cell + 1)}
              className={styles.flySlot} tabIndex={caught ? -1 : 0} aria-hidden={caught}
              style={{ opacity: 0 }}
              onClick={e => { if (!e.detail) keyCatch(f.cell); }}>
              <FlySprite kind={f.kind} />
              {keyboard && <span className={styles.key}>{f.cell + 1}</span>}
            </button>
          );
        })}
        <svg className={styles.tongue} ref={tongue} aria-hidden>
          <path fill="#ff5274" stroke="#661937" strokeLinejoin="round" />
          <path fill="none" stroke="#ff9da8" strokeLinecap="round" />
          <g>
            <circle r="3.5" fill="#ff6380" stroke="#661937" strokeWidth=".9" />
            <ellipse cx="-1" cy="-1.35" rx="1.45" ry=".8" fill="#ffd1cb" transform="rotate(-30)" />
          </g>
        </svg>
        {pops.map(pop => (
          <div key={pop.id} className={styles.pop} data-tone={pop.tone} style={{ top: pop.y, left: pop.x }}
            onAnimationEnd={e => { if (e.target === e.currentTarget) setPops(list => list.filter(p => p.id !== pop.id)); }}>
            <b className="font-display">{pop.label}</b>
            <i /><i /><i /><i /><i />
          </div>
        ))}
        {!!count && (
          <div className={styles.countdown} aria-live="polite">
            <strong className="font-display" key={count}>{count}</strong>
            <span>{count === 3 ? 'Tap or swipe' : count === 2 ? 'Dodge red traps' : 'Go for gold!'}</span>
          </div>
        )}
      </div>
      <div className={styles.roundFooter}>
        <span>{phase.name}</span>
        {target > 0 && <span><Trophy size={14} /> {hud.score > target ? '+' + (hud.score - target) : 'Beat ' + target}</span>}
      </div>
      {callout && <b role="status" key={callout} className={'font-display ' + styles.callout}>{callout}</b>}
    </div>
  );
}
