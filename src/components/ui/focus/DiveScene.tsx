'use client';

import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { useTheme } from 'next-themes';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import Fly from '@/components/ui/fly';
import { FlyMark } from '@/components/ui/FlyAmount';
import { AchievementBadge } from '@/components/quests/AchievementBadge';
import { MAX_DURATION_MINUTES } from '@/lib/frogodoroStore';
import { playCatch, playGulp, playMilestone, playPop, playTongue, primeCatchSounds } from '@/lib/catchSounds';
import { hapticImpact, hapticSelect } from '@/lib/haptics';
import type { WardrobeSlot } from '@/lib/skins/catalog';
import {
  Blades, Bubble, Catfish, ClamBase, ClamLid, GlowLight, LanternFish, LilyPad, LotusOnPad, LotusStem,
  PondFish, PondFloor, StemSnail, Tadpole, Tongue, Turtle, lickAt, lickLength, type LeafSpot,
} from './pondLife';
import { back, clamp, ease, lerp, out, seg, wavy } from './motion';
import { waterFor } from './water';

export type Climb = { key: string; flies: number; badge?: number | null; instant?: boolean };

type Mark = { m: number; side: 1 | -1 | 0; shown: number; live: boolean };
type Stage = { kind: 'rest' | 'launch' | 'under' | 'climb'; at: number; from: number; climb?: Climb };

type Props = {
  mode: 'setup' | 'dive' | 'break';
  minutes: number;
  elapsed: () => number;
  indices?: Partial<Record<WardrobeSlot, number>>;
  water: number;
  top: number;
  bottom: number;
  split?: boolean;
  still?: boolean;
  inPage?: boolean;
  climb?: Climb | null;
  cheer?: number;
  nextBadge?: { minutes: number; level: number } | null;
  onMinutes?: (minutes: number) => void;
  onFineTune?: () => void;
  onFly?: (caught: number) => void;
  onLanded?: () => void;
  onFrogReady?: () => void;
};

const FROG_W = 190;
const FROG_H = Math.round(FROG_W * 1.125);
const BUBBLE = 114;
const DIVE_SCALE = 92;
const REACH = 45;
const PINK = ['#ff9db1', '#ffd3da', '#8a3350'];
const GOLD = ['#ffd867', '#fff0b5', '#85591a'];
const FLY_SPOTS = [[96, -204], [142, -168], [322, -196], [64, -150], [352, -154]];
const VISIT_SECONDS = 24;
const PLAIN = { skin: 0, hat: 0, body: 0, hand_item: 0 };

const STOP_GAP = 27;

function stopsFor(span: number, scale: number) {
  if (span <= 50) return [5, 15, 25, 35, 45];
  if (span <= 95 && scale * 15 >= STOP_GAP) return [15, 30, 45, 60, 75, 90];
  if (scale * 30 >= STOP_GAP) return [30, 60, 90, 120, 150, 180];
  return [60, 120, 180];
}

export function snapMinutes(value: number) {
  const step = value < 5 ? 1 : 5;
  return clamp(Math.round(value / step) * step, 1, MAX_DURATION_MINUTES);
}

function climbPlan(climb: Climb, mouthToClam: number) {
  const lick = 1.1;
  const rise = climb.badge ? lick + mouthToClam + 0.55 : 0.35;
  const top = rise + 2.3;
  const flies = Array.from({ length: Math.min(climb.flies, FLY_SPOTS.length) }, (_, i) => top + 1.35 + i * 0.95);
  const landed = flies.length ? flies[flies.length - 1] + 1 : top + 1.5;
  return { lick, rise, top, flies, landed };
}

export function DiveScene(props: Readonly<Props>) {
  const { mode, minutes, indices, water, top, bottom, split = false, still = false, inPage = false, climb, cheer = 0, nextBadge, onMinutes, onFrogReady } = props;
  const reduced = !!useReducedMotion();
  const { resolvedTheme } = useTheme();
  const look = useMemo(() => waterFor(water, resolvedTheme === 'dark'), [water, resolvedTheme]);
  const root = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const live = useRef(props);
  live.current = props;

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () => setSize({ w: element.clientWidth, h: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const [scene] = useState(() => ({
    now: 0,
    stage: (climb
      ? { kind: 'climb', at: 0, from: minutes, climb }
      : { kind: mode === 'dive' ? 'under' : 'rest', at: 0, from: 0 }) as Stage,
    zoom: mode === 'setup' ? 0 : 1,
    bloom: mode === 'break' && !climb ? 1 : 0,
    depth: 0,
    elapsed: mode === 'dive' ? props.elapsed() : 0,
    span: Math.max(REACH, minutes),
    pick: minutes,
    ledge: 0,
    drag: null as null | { y: number; from: number; grab: number; moved: boolean; onHandle: boolean },
    floor: 0,
    unit: 1,
    marks: new Map<string, Mark>(),
    fired: new Set<string>(),
    lastMode: mode,
    lastClimb: climb?.key,
    busy: true,
  }));

  if (scene.lastMode !== mode || scene.lastClimb !== climb?.key) {
    const fresh = climb && scene.lastClimb !== climb.key ? climb : null;
    const was = scene.lastMode;
    scene.lastMode = mode;
    scene.lastClimb = climb?.key;
    if (fresh) {
      scene.fired.clear();
      scene.stage = { kind: 'climb', at: scene.now, from: scene.depth, climb: fresh };
    } else if (mode === 'dive') {
      scene.elapsed = props.elapsed();
      scene.stage = { kind: scene.elapsed > 0.2 ? 'under' : 'launch', at: scene.now, from: 0 };
    } else if (was === 'dive') {
      scene.fired.clear();
      scene.stage = { kind: 'climb', at: scene.now, from: scene.depth, climb: { key: 'home', flies: 0 } };
    }
  }

  if (climb?.instant && scene.stage.climb?.key === climb.key) scene.stage.climb = climb;

  const frogRef = useRef<FrogHandle>(null);
  useEffect(() => {
    if (cheer) frogRef.current?.fireEmote('celebrate');
  }, [cheer]);

  useEffect(() => {
    if (still) return;
    if (climb) primeCatchSounds();
    const advance = (dt: number) => {
      const p = live.current;
      scene.now += dt;
      const s = scene.now - scene.stage.at;
      if (scene.stage.kind === 'launch' && s > 5.6) scene.stage = { ...scene.stage, kind: 'under' };
      const goal = p.mode === 'setup' && scene.stage.kind !== 'climb' ? 0 : 1;
      scene.zoom = clamp(scene.zoom + clamp(goal - scene.zoom, -dt / 1.1, dt / 1.2));
      if (p.mode === 'dive') {
        const target = p.elapsed();
        scene.elapsed = Math.abs(target - scene.elapsed) > 1 ? target : lerp(scene.elapsed, target, Math.min(1, dt * 1.6));
      }
      const drag = scene.drag;
      if (!drag) {
        const span = Math.max(REACH, p.minutes);
        scene.span = lerp(scene.span, span, Math.min(1, dt * 7));
        scene.pick = lerp(scene.pick, p.minutes, Math.min(1, dt * 13));
        if (Math.abs(scene.pick - p.minutes) < 0.02) scene.pick = p.minutes;
      } else if (drag.moved && scene.span < MAX_DURATION_MINUTES) {
        const box = root.current?.getBoundingClientRect();
        const past = box ? (drag.y - box.top) / scene.unit - drag.grab - scene.floor : 0;
        if (past > 4) {
          const before = snapMinutes(scene.pick);
          scene.span = Math.min(MAX_DURATION_MINUTES, scene.span + dt * (9 + clamp(past / 40, 0, 1.6) * 14));
          scene.pick = scene.span;
          if (snapMinutes(scene.pick) !== before) hapticSelect();
        }
      }
      scene.marks.forEach((mark, key) => {
        mark.shown = clamp(mark.shown + (mark.live ? dt : -dt) * 6);
        if (!mark.live && !mark.shown) scene.marks.delete(key);
      });
      scene.busy = !!drag || scene.stage.kind === 'launch' || scene.stage.kind === 'climb' ||
        Math.abs(goal - scene.zoom) > 0.001 || Math.abs(scene.pick - p.minutes) > 0.02 || Math.abs(scene.span - Math.max(REACH, p.minutes)) > 0.1;
    };
    if (reduced) {
      const step = () => { advance(8); advance(8); tick(); };
      step();
      const id = window.setInterval(step, 1000);
      return () => window.clearInterval(id);
    }
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const gap = now - last;
      if (!scene.busy && gap < 30) return;
      last = now;
      advance(Math.min(0.1, gap / 1000));
      tick();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [scene, still, reduced, climb]);

  const { w, h } = size;
  const u = split ? clamp(h / 640, 0.5, 1) : clamp(Math.min(w / 390, h / 800), 0.6, 1.15);
  const W = w / u;
  const H = h / u;
  const ox = split ? W * 0.7 - 195 : (W - 390) / 2;
  const surface0 = (split ? 24 : top / u) + 160;
  const floorY = Math.max(surface0 + 60, H - (split ? 24 : bottom / u) - 42);
  const K = Math.min(7.6, (floorY - surface0) / scene.span);
  scene.floor = floorY;
  scene.unit = u;

  const t = reduced ? 1 : scene.now;
  const { stage } = scene;
  const s = stage.climb?.instant || (reduced && stage.kind === 'climb') ? 1e4 : scene.now - stage.at;
  const go = ease(scene.zoom);
  const underY = H * 0.557;
  const wanted = clamp(split ? H * 0.5 : Math.min(H * 0.45, H - bottom / u - 46), 205, H * 0.6);
  scene.ledge = scene.ledge ? lerp(scene.ledge, wanted, reduced ? 1 : 0.12) : wanted;
  const surface = lerp(surface0, scene.ledge, go);

  const sinking = stage.kind === 'under' || (reduced && stage.kind === 'launch') ? 1 : stage.kind === 'launch' ? ease(seg(s, 1.1, 5.4)) : 0;
  const clamDrop = 1.52 * DIVE_SCALE;
  const clamX = ox + 322;
  const plan = useMemo(() => climbPlan(
    stage.climb ?? { key: '', flies: 0 },
    lickLength({ x: 232, y: 0 }, { x: 320, y: clamDrop + 14 }),
  ), [stage.climb, clamDrop]);
  const climbing = stage.kind === 'climb';
  if (sinking > 0) {
    const lead = Math.min(2.6, minutes * 0.4);
    scene.depth = scene.elapsed + sinking * lead * (1 - clamp(scene.elapsed / Math.max(0.01, minutes)));
  } else if (climbing) {
    scene.depth = stage.from * (1 - ease(seg(s, plan.rise, plan.top)));
  } else scene.depth = 0;
  const depth = scene.depth;
  const under = clamp(depth / 1.6);
  const k = lerp(K, DIVE_SCALE, go);
  const frogY = lerp(surface, underY, under);
  const cam = depth * k - (frogY - surface);
  const y = (m: number) => surface + m * k - cam;
  const setup = mode === 'setup' ? 1 - seg(scene.zoom, 0.02, 0.32) : 0;
  const deep = Math.max(under, seg(scene.zoom, 0.7, 1));

  const blooming = climbing ? s > plan.top + 0.4 : mode === 'break';
  scene.bloom = stage.climb?.instant || reduced ? Number(blooming) : clamp(scene.bloom + (blooming ? 0.016 : -0.03));
  const open = lerp(0.04, 1, blooming ? back(scene.bloom) : ease(scene.bloom));

  const cx = ox + lerp(243, 231, under);
  const sx = ox + lerp(60, 53, under);
  const frogScale = lerp(0.86, 1, go);
  const bob = Math.sin(t * 1.6) * 3.5 * under;
  const splashAt = climbing ? plan.top + 0.1 : stage.kind === 'launch' ? 1.4 : 1e9;
  const feet = frogY + bob + (climbing ? Math.sin(seg(s, plan.top + 0.15, plan.top + 0.65) * Math.PI) * 5 : 0);
  const puff = climbing ? 1 - seg(s, plan.top, plan.top + 0.12) : stage.kind === 'launch' ? seg(s, 0.3, 0.9) : Number(stage.kind === 'under');
  const mouth = { x: cx + 1, y: feet - FROG_H * 0.228 * frogScale };

  const clamY = y((climbing ? stage.from : minutes) + 1.52);
  const badgeLevel = climbing ? stage.climb?.badge ?? 0 : 0;
  const yawn = badgeLevel ? back(seg(s, 0.15, 0.8)) * (1 - ease(seg(s, plan.lick + 0.9, plan.lick + 1.4))) : 0;
  const pearl = { x: clamX - 2, y: clamY - lerp(12, 34, yawn) };
  const flies = climbing ? plan.flies.map((at, i) => ({
    at,
    x: ox + FLY_SPOTS[i][0] + Math.sin(t * 1.9 + i * 2) * 8,
    y: surface + FLY_SPOTS[i][1] * Math.min(1, (surface - 40) / 204) + Math.cos(t * 2.3 + i) * 6,
  })) : [];
  const licks = [...(badgeLevel ? [{ ...pearl, at: plan.lick, badge: true }] : []), ...flies.map((fly) => ({ ...fly, badge: false }))]
    .map((l) => ({ ...l, end: l.at + lickLength(mouth, l) }));
  const lick = climbing ? licks.find((l) => s >= l.at && s < l.end) : undefined;
  const tongue = lick ? lickAt(mouth, lick, s - lick.at) : null;
  const eaten = licks.filter((l) => !l.badge && s >= l.end).length;
  const badgeLick = licks.find((l) => l.badge);
  const grabbed = !!badgeLick && (s >= badgeLick.end || (lick?.badge && !!tongue?.hit));
  const settle = badgeLick ? ease(seg(s, badgeLick.end, badgeLick.end + 0.4)) : 0;
  const badgeAt = !grabbed ? pearl : lick?.badge && tongue ? tongue.shape.tip : { x: lerp(mouth.x, cx, settle), y: lerp(mouth.y, feet - 8, settle) };
  const mouthOpen = climbing && licks.some((l) => s > l.at - 0.12 && s < l.end + 0.06);
  const landed = climbing && s >= plan.landed;

  useEffect(() => {
    if (!climbing || stage.climb?.instant) return;
    const once = (key: string, due: boolean, run: () => void) => {
      if (!due || scene.fired.has(key)) return;
      scene.fired.add(key);
      if (!reduced) run();
    };
    once('pop', s > plan.top, () => { playPop(1); hapticImpact(); });
    licks.forEach((l, i) => {
      once(`out${i}`, s > l.at, () => playTongue());
      once(`hit${i}`, !!(lick === l && tongue?.hit) || s > l.end, () => { hapticImpact(); if (l.badge) playMilestone(); else playCatch(i); });
      once(`in${i}`, s > l.end, () => playGulp());
    });
  });
  useEffect(() => { if (eaten) live.current.onFly?.(eaten); }, [eaten]);
  useEffect(() => {
    if (!landed) return;
    live.current.onLanded?.();
    if (live.current.mode !== 'break') scene.stage = { kind: 'rest', at: scene.now, from: 0 };
  }, [landed, scene]);

  const overSky = y(0) > 150;
  const white = overSky ? Number(resolvedTheme === 'dark') : look.night ? 1 : clamp((depth - (underY - 130) / DIVE_SCALE - 16.2) / 0.5);
  const inkStep = Math.round(white * 10);
  const lowInkStep = Math.round((look.night ? 1 : Math.max(clamp((H - 20 - y(17)) / 40), clamp((H - 40 - clamY) / 20))) * 10);
  useEffect(() => {
    const target = root.current?.closest<HTMLElement>('[data-dive-stage]')?.style;
    target?.setProperty('--dive-ink', inkAt(inkStep));
    target?.setProperty('--dive-ink-low', inkAt(lowInkStep));
  }, [inkStep, lowInkStep]);

  const pickMinutes = mode === 'setup' ? scene.pick : minutes;
  const shown = snapDisplay(scene.drag ? snapMinutes(pickMinutes) : minutes);
  const handleY = y(pickMinutes);
  const bend = (at: number) => Math.sin((at - y(0)) / 62 + t * 0.7) * lerp(3.2, 4.2, under) * clamp((at - y(0)) / 40);
  const stops = stopsFor(scene.span, K);
  const firstMarks = scene.marks.size === 0;
  scene.marks.forEach((mark) => { mark.live = false; });
  stops.forEach((m, i) => {
    const side = i === 0 ? 0 : i % 2 ? 1 : -1;
    const mark = scene.marks.get(`${m}:${side}`);
    if (mark) mark.live = true;
    else scene.marks.set(`${m}:${side}`, { m, side, shown: Number(firstMarks), live: true });
  });
  const marks = [...scene.marks.values()];
  const labels = [...new Set(marks.map(({ m }) => m))].map((m) => ({ m, shown: clamp(marks.reduce((sum, mark) => sum + (mark.m === m ? mark.shown : 0), 0)) }));
  const firstLeaf = Math.max(4, Math.ceil((depth - (underY + 60) / DIVE_SCALE) / 4) * 4);
  const leaves: LeafSpot[] = setup > 0.5
    ? marks.flatMap(({ m, side, shown }) => (side ? [{ m, y: y(m), side, s: 0.82, grow: ease(shown), on: m <= pickMinutes + 0.2 }] : []))
    : Array.from({ length: 5 }, (_, i) => firstLeaf + i * 4).filter((m) => m <= minutes + 0.5).map((m) => {
      const side = (m / 4) % 2 ? 1 : -1;
      const tuck = !split && side > 0 ? 1 - under * 0.52 * (1 - clamp((y(m) - underY + 190) / 60)) : 1;
      return { m, y: y(m), side, s: lerp(0.82, 1, go) * tuck, on: m <= depth + 0.2 };
    });

  const setFromPointer = (clientY: number) => {
    const drag = scene.drag;
    const box = root.current?.getBoundingClientRect();
    if (!drag || !box) return;
    drag.y = clientY;
    const local = (clientY - box.top) / u - drag.grab;
    const before = snapMinutes(scene.pick);
    scene.pick = clamp((local - surface0) / K, 1, scene.span);
    if (snapMinutes(scene.pick) !== before) hapticSelect();
  };

  const release = () => {
    const drag = scene.drag;
    scene.drag = null;
    if (!drag) return;
    if (!drag.moved && drag.onHandle) {
      live.current.onFineTune?.();
      return;
    }
    const next = drag.moved ? snapMinutes(scene.pick) : stops.reduce((best, m) => (Math.abs(m - scene.pick) < Math.abs(best - scene.pick) ? m : best), stops[0]);
    live.current.onMinutes?.(next);
  };

  const frog = useMemo(() => (
    <Frog ref={frogRef} width={FROG_W} height={FROG_H} indices={indices ?? PLAIN} visualOffsetY={0} ignoreIdlePause pokeable={false}
      mouthOpen={mouthOpen} oversample={Math.max(1, u)} arrive={mode === 'setup' ? 'hop' : undefined}
      placeholder={!indices || (!indices.skin && !indices.hat && !indices.body && !indices.hand_item)} onDressed={onFrogReady} />
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [indices, mouthOpen, u]);

  const visit = (() => {
    if (stage.kind !== 'under' && stage.kind !== 'launch') return null;
    const since = s - 3;
    if (since < 0 || reduced) return null;
    const dur = clamp(7.5 * (W / 390), 7.5, 15);
    const q = (since % VISIT_SECONDS) / dur;
    if (q >= 1) return null;
    const order = look.guest ? ['shoal', 'guest', 'gold', 'tads'] : ['shoal', 'pink', 'tads', 'gold'];
    return { q, kind: order[Math.floor(since / VISIT_SECONDS) % order.length] };
  })();
  const swimX = visit ? lerp(-200, W + 200, visit.q) : 0;
  const low = visit ? H * 0.8 - visit.q * 46 : 0;
  const high = visit ? H * 0.337 - visit.q * 20 : 0;
  const repeat = (from: number, gap: number) => {
    const first = Math.max(0, Math.floor((depth - 5 - from) / gap));
    return Array.from({ length: Math.ceil(12 / gap) + 1 }, (_, i) => first + i).map((n) => ({ n, m: from + n * gap }));
  };

  const splash = Array.from({ length: 7 }, (_, i) => {
    const q = seg(s, splashAt, splashAt + 0.75);
    if (q <= 0 || q >= 1) return null;
    const angle = -Math.PI * (0.16 + (0.68 * i) / 6);
    return <path key={i} transform={`translate(${cx + Math.cos(angle) * 118 * out(q)} ${y(0) + 6 + Math.sin(angle) * 86 * out(q) + 110 * q * q}) scale(${1 - q * 0.7})`} d="M0-10Q9 2 0 7Q-9 2 0-10Z" fill="#c4f0ed" stroke="#2f7f86" strokeWidth="2.5" />;
  });
  const badgeOnStem = setup > 0 && nextBadge && nextBadge.minutes <= scene.span + 0.5 ? nextBadge : null;
  const badgeY = badgeOnStem ? clamp(y(badgeOnStem.minutes), surface + 62, Math.max(surface + 62, floorY - 16)) : 0;
  const box = `0 0 ${W} ${H}`;

  return (
    <div ref={root} className="absolute inset-0 overflow-hidden" style={{ background: look.sky }}>
      {w > 0 && (
        <div className="absolute left-0 top-0 origin-top-left text-[#14432f]" style={{ width: W, height: H, transform: `scale(${u})` }}>
          <svg aria-hidden viewBox={box} className="absolute inset-0 h-full w-full" strokeLinecap="round" strokeLinejoin="round">
            {look.bands.map(([m, color], i) => y(m) < H + 10 && <path key={m} d={`${wavy(Math.max(-20, y(m)), t * 1.1 + i, i ? 6 : 3, W)}V${H + 40}H-10Z`} fill={color} />)}
            {deep > 0 && (
              <g opacity={deep}>
                {repeat(7.6, 7.8).map(({ n, m }) => <Blades key={n} x={W - 38 - (n % 2) * 24} y={y(m)} h={150 + (n % 3) * 25} sway={Math.sin(t + n)} color={look.weed} opacity={0.16 + (n % 3) * 0.04} />)}
                {look.glow && repeat(4.6, 2.3).map(({ n, m }) => <GlowLight key={n} x={((n * 151) % 360) / 360 * (W - 30) + 15} y={y(m)} r={6 + (n * 5) % 6} t={t} color={look.glow!} />)}
                {depth > (look.glow ? 5 : 17) && Array.from({ length: 14 }, (_, i) => (
                  <circle key={i} cx={20 + ((i * 97) % 350) / 350 * (W - 40)} cy={(((i * 173) % (H + 80)) - (cam * 0.6) % (H + 80) + 2 * (H + 80)) % (H + 80) - 40} r={2 + (i % 3)} fill={look.glow ?? '#d6fff2'} opacity={0.35 + 0.35 * Math.sin(t * 2 + i * 1.7)} />
                ))}
                <PondFloor y={clamY - 7} width={W} height={H} t={t} fill={look.floor[0]} top={look.floor[1]} />
                {clamY < H + 80 && <ClamLid x={clamX} y={clamY} open={Math.max(0, yawn)} />}
              </g>
            )}
            <LotusStem x={sx} top={y(0) + 8} bottom={deep > 0 ? clamY + 8 : H + 100} height={H} lit={lerp(y(depth), handleY, setup)} leaves={leaves} t={t} bend={bend} />
            {deep > 0 && (
              <g opacity={deep}>
                {repeat(8.1, 13).filter(({ m }) => m < minutes - 1).map(({ n, m }) => {
                  const at = y(m) - (reduced ? 0 : (t * 0.7) % 60);
                  return <StemSnail key={n} x={sx + 6 + bend(at)} y={at} t={t} />;
                })}
                {visit?.kind === 'shoal' && [0, 1, 2].map((i) => <PondFish key={i} x={swimX - i * 62 + 60} y={low + (i % 2) * 40 + Math.sin(t * 2 + i) * 5} s={0.8} wag={Math.sin(t * 8 + i)} />)}
                {visit?.kind === 'pink' && <PondFish x={W - swimX} y={high + 14 + Math.sin(t * 1.7) * 6} s={1.15} flip skin={PINK} wag={Math.sin(t * 6)} />}
                {visit?.kind === 'gold' && [0, 1, 2, 3].map((i) => <PondFish key={i} x={swimX - i * 50 + 75} y={high + ((i * 2) % 3) * 18 + Math.sin(t * 2.4 + i) * 4} s={0.66} skin={GOLD} wag={Math.sin(t * 8 + i)} />)}
                {visit?.kind === 'guest' && (look.guest === 'turtle' ? <Turtle x={swimX} y={low} s={1.15} t={t} />
                  : look.guest === 'catfish' ? <Catfish x={swimX} y={low} s={1.1} t={t} />
                  : <LanternFish x={swimX} y={low} s={1.1} t={t} />)}
              </g>
            )}
            {under >= 1 && Array.from({ length: 5 }, (_, i) => {
              const q = (t * 0.3 + i * 0.618) % 1;
              return <circle key={i} cx={cx - 70 + ((i * 53) % 140) + Math.sin(t * 2 + i) * 4} cy={feet - 40 - BUBBLE * 0.86 - q * 70} r={(3 + (i % 3) * 1.6) * Math.min(1, q * 5)} fill="#eafffb" fillOpacity=".3" stroke="#fff" strokeWidth="2" opacity={q > 0.8 ? (1 - q) * 5 : 1} />;
            })}
            {y(0) > -80 && <LotusOnPad x={sx} y={y(0) + 2} open={open} sway={Math.sin(t * 1.3) * 2.5} />}
            <LilyPad x={cx} y={feet + 4} s={0.56 * frogScale} />
            {under < 1 && go > 0.5 && (
              <g fill="none" stroke="#fff" strokeWidth="3.6" opacity={(1 - under) * go}>
                <path d={`M${cx - 104} ${y(0) + 32}q46 24 104 24q48 0 90-18M${cx - 60} ${y(0) + 72}h34m10 0h5M${sx - 34} ${y(0) + 25}q14 9 26 11`} />
              </g>
            )}
            {splash}
          </svg>

          <div aria-hidden className="pointer-events-none absolute" style={{ left: cx - FROG_W / 2, top: feet - FROG_H * 0.8177 + 5, transform: `scale(${frogScale})`, transformOrigin: '50% 81.8%' }}>
            {frog}
          </div>

          {badgeLevel > 0 && !grabbed && yawn > 0 && (
            <span aria-hidden className="absolute" style={{ left: badgeAt.x - 28, top: badgeAt.y - 28, opacity: clamp(yawn * 4), transform: `scale(${lerp(0.5, 1, clamp(yawn))}) rotate(${Math.sin(t * 1.8) * 5}deg)` }}>
              <AchievementBadge metric="focus_minutes" level={badgeLevel} className="size-[56px]" />
            </span>
          )}
          <svg aria-hidden viewBox={box} className="pointer-events-none absolute inset-0 h-full w-full" strokeLinecap="round">
            {deep > 0 && clamY < H + 80 && <g opacity={deep}><ClamBase x={clamX} y={clamY} asleep={yawn < 0.1} /></g>}
            {visit?.kind === 'tads' && Array.from({ length: 5 }, (_, i) => {
              const at = (q: number) => {
                const v = q * 1.5 - i * 0.09;
                if (v < 0.35) return { x: lerp(-60, cx - 138, v / 0.35), y: feet - 34 - (0.35 - v) * 420 };
                if (v < 0.95) { const g = Math.PI * (1 - (v - 0.35) / 0.6); return { x: cx + Math.cos(g) * 138, y: feet - 34 + Math.sin(g) * 138 }; }
                return { x: lerp(cx + 138, W + 60, (v - 0.95) / 0.35), y: feet - 34 - (v - 0.95) * 420 };
              };
              const p0 = at(visit.q), p1 = at(visit.q + 0.006);
              return <Tadpole key={i} x={p0.x} y={p0.y} a={(Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI} s={0.86} wag={Math.sin(t * 13 + i * 1.3)} />;
            })}
            {puff > 0 && <Bubble x={cx} y={feet - 34} r={BUBBLE * back(puff)} t={t} />}
            {tongue && <Tongue shape={tongue.shape} />}
          </svg>
          {badgeLevel > 0 && grabbed && (
            <span aria-hidden className="absolute" style={{ left: badgeAt.x - 28, top: badgeAt.y - 28 }}>
              <AchievementBadge metric="focus_minutes" level={badgeLevel} className="size-[56px]" />
            </span>
          )}
          {climbing && s > plan.top - 0.7 && flies.map((fly, i) => {
            const own = licks[i + (badgeLevel ? 1 : 0)];
            if (s >= own.end - 0.03) return null;
            const at = lick === own && tongue?.hit ? tongue.shape.tip : { x: fly.x, y: fly.y - cam };
            return <span key={i} aria-hidden className="absolute" style={{ left: at.x - 23, top: at.y - 23 }}><Fly size={46} interactive={false} alwaysPlay ignoreIdlePause oversample={1.5} /></span>;
          })}

          {setup > 0 && (
            <div className="absolute inset-0" style={{ opacity: setup }}>
              {labels.map(({ m, shown }) => (
                <span key={m} aria-hidden className={`absolute text-[17px] font-extrabold tabular-nums ${m > 17 || look.night ? 'text-white' : ''}`}
                  style={{ left: ox + 112, top: y(m) - 22, opacity: Math.min(shown, clamp((Math.abs(pickMinutes - m) * k - 32) / 10), clamp((m * k - 24) / 8), clamp((floorY + 38 - y(m)) / 8)) }}>{m}</span>
              ))}
              {badgeOnStem && (
                <>
                  <svg aria-hidden viewBox={box} className="absolute inset-0 h-full w-full"><path d={`M${ox + 236} ${badgeY}H${ox + 290}`} stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeDasharray=".1 10" /></svg>
                  <span className="absolute flex w-[100px] flex-col items-center" style={{ left: ox + 280, top: badgeY - 38 }}>
                    <span style={{ transform: `scale(${minutes >= badgeOnStem.minutes ? 1.08 : 1})` }} className="motion-safe:transition-transform motion-safe:duration-200">
                      <AchievementBadge metric="focus_minutes" level={badgeOnStem.level} className="size-[72px]" />
                    </span>
                    <span className={`mt-0.5 whitespace-nowrap text-[14px] font-extrabold ${badgeOnStem.minutes > 14 || look.night ? 'text-white' : ''}`}>{badgeOnStem.minutes} min badge</span>
                  </span>
                </>
              )}
              <div
                className={`absolute select-none ${inPage ? 'pointer-events-none' : 'cursor-grab touch-none active:cursor-grabbing'}`}
                style={{ left: ox + 4, width: 196, top: surface + 12, height: H - surface - 12 - (split ? 0 : bottom / u) }}
                onPointerDown={(event) => {
                  if (event.button) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  const rect = root.current!.getBoundingClientRect();
                  const local = (event.clientY - rect.top) / u;
                  const onHandle = Math.abs(local - handleY) < 34;
                  scene.drag = { y: event.clientY, from: event.clientY, grab: onHandle ? local - handleY : 0, moved: false, onHandle };
                  if (!onHandle) setFromPointer(event.clientY);
                }}
                onPointerMove={(event) => {
                  const drag = scene.drag;
                  if (!drag) return;
                  if (!drag.moved && Math.abs(event.clientY - drag.from) < 5) return;
                  drag.moved = true;
                  setFromPointer(event.clientY);
                }}
                onPointerUp={release}
                onPointerCancel={release}
              >
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Focus length"
                  aria-valuemin={1}
                  aria-valuemax={MAX_DURATION_MINUTES}
                  aria-valuenow={shown}
                  aria-valuetext={`${shown} minutes`}
                  onKeyDown={(event) => {
                    const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1, PageUp: -5, PageDown: 5 }[event.key];
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      live.current.onFineTune?.();
                    }
                    if (!step) return;
                    event.preventDefault();
                    onMinutes?.(clamp(Math.round(minutes) + step, 1, MAX_DURATION_MINUTES));
                  }}
                  className="pointer-events-auto absolute flex h-[60px] cursor-grab touch-none items-center rounded-full border border-border bg-card pr-6 text-foreground shadow-[0_4px_0_hsl(var(--border))] outline-none focus-visible:ring-4 focus-visible:ring-primary/50"
                  style={{ left: sx - ox - 4 + bend(handleY) - 31, top: handleY - surface - 42, transform: `scale(${scene.drag ? 1.05 : 1})`, transformOrigin: '31px 50%' }}
                >
                  <span className="ml-[5px] grid size-[50px] place-items-center rounded-full bg-[#3f7d3c] text-white">
                    <span className="flex flex-col items-center" style={{ transform: `translateY(${scene.drag ? 0 : Math.sin(t * 4) * 2}px)` }}><ChevronUp size={23} strokeWidth={4} /><ChevronDown size={23} strokeWidth={4} className="-mt-2" /></span>
                  </span>
                  <span className="ml-3 text-[29px] font-black tabular-nums">{shown}</span><span className="ml-1.5 text-[18px] font-extrabold">min</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      {climbing && eaten > 0 && (
        <span aria-hidden className="absolute right-5 top-[calc(env(safe-area-inset-top)+4.25rem)] flex h-11 items-center gap-1 rounded-full border border-border bg-card pl-2 pr-4 text-[19px] font-black text-foreground shadow-[0_4px_0_hsl(var(--border))]">
          <FlyMark size={30} />+{eaten}
        </span>
      )}
    </div>
  );
}

const inkAt = (step: number) => `color-mix(in srgb, #fff ${step * 10}%, #14432f)`;

function snapDisplay(minutes: number) {
  return Math.max(1, Math.round(minutes));
}

export default DiveScene;
