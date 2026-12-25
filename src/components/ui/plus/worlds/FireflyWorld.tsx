'use client';

import { useRef, useState } from 'react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { PondLotus } from '@/components/ui/PondLotus';
import { CompanionProp } from '@/components/ui/companion/CompanionProp';
import { CompanionSparkle } from '@/components/ui/companion/CompanionSparkle';
import { Firefly } from '@/components/ui/companion/Firefly';
import { shapes, type ShapeName } from '@/components/ui/companion/tricks';
import { PackParticles, drawStar } from '@/components/ui/packs/packFx';
import { playFlyLand, playGolden, playPop, playSuccess, playThwip } from '@/lib/catchSounds';
import { CompanionFlight, type CompanionMood, type CompanionProp as PropName, type CompanionSpark, type Point } from '@/lib/companion/flight';
import { drawCachedFrogStamp, warmFrogStamps, type FrogStampIndices } from '@/lib/frogStampEngine';
import { hapticCelebrate, hapticImpact, hapticTick } from '@/lib/haptics';
import { LilyPadArt } from '../PondArt';
import { sampleLooks } from './samples';
import { World, type Stage, type Touch, type WorldProps } from './World';
import { clamp, easeOut, follow, glowOf, lerp, place, RAD, shockwave, smooth, spring, stamp, swing, TAU } from './motion';
import styles from './FireflyWorld.module.css';

const BUDS = [
  { x: -124, y: -140, size: 66 },
  { x: 118, y: -158, size: 60 },
  { x: 152, y: -40, size: 70 },
  { x: 138, y: 168, size: 84 },
  { x: -132, y: 172, size: 80 },
  { x: -154, y: -22, size: 68 },
];
const FRIENDS = [
  { x: -130, y: 119, look: sampleLooks[8], tilt: -5 },
  { x: 136, y: 114, look: sampleLooks[4], tilt: 5 },
];
const FRIEND = { width: 116, height: 126, after: 0.45, each: 0.32, bubble: 1.7 };
const HEART = 'M0 12C-10 5-14-1-14-6C-14-11-10-14-6.5-14C-3.5-14-1-12 0-9C1-12 3.5-14 6.5-14C10-14 14-11 14-6C14-1 10 5 0 12Z';
const SEAT = { y: 38, scale: 1.2 };
const FROG = { wide: 120 * SEAT.scale, head: SEAT.y - 5 * SEAT.scale, floor: SEAT.y + 61 * SEAT.scale };
const DRAW = FROG.wide * 0.0061;
const AUTO_AFTER = 1.2;
const TRAIL_LIFE = 0.95;
const FLY = 92;
const DETAIL = 2;
const POINTS = 110;
const VEIL = 0.22;
const REST = 0.55;
const RAINBOW = ['#ff6f9f', '#ffd44a', '#5fe6d2', '#a98bff'];

type Stunt = Parameters<CompanionFlight['stunt']>[0];
type Act = { stunt: Stunt; cap: number } | { shape: ShapeName };
const SHOW: Act[] = [
  { stunt: 'visit', cap: 6 }, { stunt: 'firework', cap: 4.4 }, { shape: 'crown' }, { stunt: 'plane', cap: 7.4 }, { stunt: 'spin', cap: 6 },
  { stunt: 'bonk', cap: 7 }, { shape: 'wings' }, { stunt: 'kiss', cap: 4 }, { stunt: 'lights', cap: 7 }, { stunt: 'puff', cap: 7 },
  { shape: 'star' }, { stunt: 'loop', cap: 4 }, { stunt: 'drop', cap: 6 }, { stunt: 'peekaboo', cap: 7 }, { shape: 'flower' },
  { stunt: 'hop', cap: 5 }, { stunt: 'blink', cap: 5 }, { stunt: 'nap', cap: 6 }, { shape: 'moon' },
];
let nextAct = 0;

type Dot = { x: number; y: number; age: number };
type Mote = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number };
type Drawing = { points: Point[]; tint: readonly string[]; from: number; seconds: number; gone: number };
type Spark = { key: number; kind: CompanionSpark; x: number; y: number; scale: number; flip: boolean };

function outline(name: ShapeName) {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', shapes[name].around);
  const length = path.getTotalLength();
  return Array.from({ length: POINTS + 1 }, (_, i) => {
    const point = path.getPointAtLength((i / POINTS) * length);
    return { x: (point.x - 220) * DRAW, y: FROG.floor + (point.y - 211) * DRAW };
  });
}

export function FireflyWorld({ slot, onDone, look }: WorldProps & { look: FrogStampIndices }) {
  const [lit, setLit] = useState<boolean[]>(() => BUDS.map(() => false));
  const [face, setFace] = useState<{ mood: CompanionMood; waving: boolean; prop: PropName | null; flipped: boolean; flapping: boolean }>(
    { mood: 'happy', waving: false, prop: null, flipped: false, flapping: true });
  const [sparkles, setSparkles] = useState<Spark[]>([]);
  const [hint, setHint] = useState<string | null>('Drag the light');
  const fly = useRef<HTMLSpanElement>(null);
  const body = useRef<HTMLSpanElement>(null);
  const turn = useRef<HTMLSpanElement>(null);
  const seat = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLCanvasElement>(null);
  const frog = useRef<FrogHandle>(null);
  const buds = useRef<Array<HTMLSpanElement | null>>([]);
  const friends = useRef<Array<HTMLDivElement | null>>([]);

  const make = (still: boolean) => {
    const warm = glowOf('#ffe27a');
    const rose = glowOf('#ff8fc0');
    const hole = glowOf('#ffffff');
    const sparks = new PackParticles();
    const trail: Dot[] = [];
    const motes: Mote[] = [];
    const drawings: Drawing[] = [];
    const woken: number[] = BUDS.map(() => (still ? -9 : 0));
    let pos = { x: -260, y: -160 };
    let speed = { x: 0, y: 0 };
    let finger: Touch | null = null;
    let steering = false;
    let quiet = 0;
    let tracing: Drawing | null = null;
    let traceNext = 0;
    let done = still;
    let show = still;
    let restAt = 0;
    let capAt = 0;
    let facing = 0;
    let level = still ? 1 : 0;
    let night = 0;
    let disco = 0;
    let discoOn = false;
    let dimmed = false;
    let sparkNo = 0;
    let time = 0;
    let last: Stage | null = null;
    let faceKey = '';
    let cancel = () => {};
    let friendsAt = still ? -9 : 0;
    const printed: boolean[] = FRIENDS.map(() => false);
    const joined: number[] = FRIENDS.map(() => (still ? -9 : 0));
    const cheered = FRIENDS.map(() => -9);
    const loved = FRIENDS.map(() => -9);
    const cheer = (wait = 0) => FRIENDS.forEach((_, index) => { cheered[index] = time + wait + index * 0.14; });
    let fan = 0;

    const world = {
      size: FLY * 0.92,
      stage: () => ({
        x: 0, head: FROG.head, floor: FROG.floor, unit: FROG.wide,
        left: -(last?.width ?? 393) / 2 / (last?.unit ?? 1) + FLY * 0.46, right: (last?.width ?? 393) / 2 / (last?.unit ?? 1) - FLY * 0.46,
        top: -(last?.y ?? 300) / (last?.unit ?? 1),
      }),
      surface: (x: number) => {
        const box = seat.current?.parentElement?.getBoundingClientRect();
        const top = box && last && frog.current?.topAt(box.left + last.x + x * last.unit);
        return box && last && typeof top === 'number' ? (top - box.top - last.y) / last.unit : null;
      },
      calm: () => false,
      talking: () => false,
      ready: () => true,
      gaze: () => finger,
      emote: (name: Parameters<FrogHandle['fireEmote']>[0]) => { frog.current?.fireEmote(name); },
      spark: (kind: CompanionSpark, at: Point) => {
        if (!last) return;
        sparkNo += 1;
        const spark = { key: sparkNo, kind, x: last.x + at.x * last.unit, y: last.y + at.y * last.unit, scale: flight.depth, flip: flight.flipped };
        setSparkles((list) => [...list.slice(-3), spark]);
        if (kind === 'heart') { playPop(4); hapticTick(); }
        if (kind === 'sparks') { playPop(2); hapticImpact(); }
        if (kind === 'boom') {
          cheer(0.1);
          playGolden();
          hapticCelebrate();
          sparks.confetti(spark.x, spark.y, RAINBOW, last.unit * 1.1);
          sparks.confetti(spark.x, spark.y, ['#ffd75e', '#ffffff'], last.unit * 0.6);
        }
      },
      lights: (on: boolean) => { discoOn = on; },
      dim: (on: boolean) => { dimmed = on; },
    };
    const flight = new CompanionFlight(world);

    if (still) {
      setLit(BUDS.map(() => true));
      setHint(null);
      drawings.push({ points: outline('heart'), tint: shapes.heart.tint, from: -9, seconds: 1, gone: 0 });
      pos = { x: FROG.wide * 0.72, y: FROG.head - 60 };
      onDone();
    }

    const local = (point: Touch) => (last ? { x: (point.x - last.x) / last.unit, y: (point.y - last.y) / last.unit - 34 } : point);
    const clearDrawings = () => { for (const drawing of drawings) if (!drawing.gone) drawing.gone = time; };
    const trace = (name: ShapeName) => {
      clearDrawings();
      const shape = shapes[name];
      const points = outline(name);
      if (name === 'crown') {
        const top = world.surface(0);
        const lift = top === null ? 0 : Math.min(0, top - FROG.head);
        for (const point of points) point.y += lift;
      }
      tracing = { points, tint: shape.tint, from: time + 0.34, seconds: shape.seconds * 0.82, gone: 0 };
      drawings.push(tracing);
      playThwip({ duration: shape.seconds * 0.8, reach: 0.7 });
    };
    const trick = () => {
      const act = SHOW[nextAct % SHOW.length];
      nextAct += 1;
      fan = (fan + 1) % FRIENDS.length;
      loved[fan] = time + 0.9;
      cheered[fan] = time + 0.9;
      restAt = 0;
      setSparkles([]);
      if ('shape' in act) {
        flight.play(flight.cheer());
        traceNext = 1;
        trace(act.shape);
        return;
      }
      clearDrawings();
      tracing = null;
      flight.settle();
      flight.pos = { ...pos };
      flight.flapping = true;
      capAt = time + act.cap;
      const ended = () => { restAt = time + REST; };
      flight.play((function* run() {
        yield* flight.stunt(act.stunt);
        ended();
      })());
    };
    const wake = (index: number, clock: number) => {
      woken[index] = clock;
      const count = woken.filter(Boolean).length;
      setLit(woken.map(Boolean));
      playFlyLand(count - 1);
      hapticImpact();
      if (count === 3) frog.current?.fireEmote('surprised');
      if (count === BUDS.length) {
        setHint(null);
        trace('heart');
      }
    };
    return {
      resize({ unit }: Stage) {
        const scale = unit * Math.min(2, window.devicePixelRatio || 1);
        printed.fill(false);
        for (const node of friends.current) {
          const canvas = node?.querySelector('canvas');
          if (!canvas) continue;
          canvas.width = Math.round(FRIEND.width * scale);
          canvas.height = Math.round(FRIEND.height * scale);
        }
        cancel();
        cancel = warmFrogStamps(FRIENDS.map((friend) => friend.look), Math.round(FRIEND.height * scale));
      },
      stop() {
        cancel();
      },
      down(point: Touch) {
        finger = local(point);
        quiet = 0;
        if (!show) steering = true;
      },
      move(point: Touch) {
        const to = local(point);
        if (show && !steering && finger && Math.hypot(to.x - finger.x, to.y - finger.y) > 10) {
          steering = true;
          speed = { x: 0, y: 0 };
          tracing = null;
          discoOn = dimmed = false;
          setSparkles([]);
          clearDrawings();
        }
        if (steering) finger = to;
        quiet = 0;
      },
      up(_: Touch, tapped: boolean) {
        finger = null;
        quiet = 0;
        if (show && tapped) {
          steering = false;
          playPop(3);
          hapticTick();
          trick();
        } else if (show && steering) restAt = time + 0.9;
        else if (tapped) { playPop(3); hapticTick(); }
      },
      frame(dt: number, clock: number, stage: Stage) {
        last = stage;
        time = clock;
        const { unit, back, front } = stage;
        const sx = (x: number) => stage.x + x * unit;
        const sy = (y: number) => stage.y + y * unit;
        const side = Math.min(1, (stage.width / unit / 2 - 38) / 154);
        quiet += dt;
        const lights = woken.filter(Boolean).length;

        let flying = false;
        let goal: Point | null = null;
        if (tracing) {
          const k = (clock - tracing.from) / tracing.seconds;
          const at = tracing.points[Math.round(smooth(clamp(k)) * POINTS)];
          const catchUp = clamp((clock - tracing.from + 0.34) * 2.9);
          const before = { ...pos };
          pos = { x: lerp(pos.x, at.x, catchUp), y: lerp(pos.y, at.y - 16, catchUp) };
          speed = { x: (pos.x - before.x) / Math.max(dt, 0.001), y: 0 };
          if (k >= 1) {
            const first = !done;
            tracing = null;
            speed = { x: 0, y: 0 };
            restAt = clock + 1.5;
            hapticCelebrate();
            playGolden();
            if (first) {
              done = true;
              show = true;
              steering = false;
              playSuccess();
              sparks.confetti(sx(0), sy(FROG.head), ['#ff8fc0', '#ffd75e', '#ffffff'], unit);
              frog.current?.fireEmote('loveBurst');
              setHint('Tap for a trick');
              friendsAt = clock + FRIEND.after;
              onDone();
            } else {
              const drawing = drawings[drawings.length - 1];
              for (let i = 0; i < POINTS; i += 9) sparks.sparks(sx(drawing.points[i].x), sy(drawing.points[i].y), unit * 1.3);
              frog.current?.fireEmote(traceNext ? 'tada' : 'love');
              cheer();
            }
          }
        } else if (still) {
          pos = { x: FROG.wide * 0.72, y: FROG.head - 60 };
        } else if (show && !steering && !restAt) {
          flying = true;
          flight.step(dt);
          pos = { ...flight.pos };
          if (capAt && clock > capAt) { capAt = 0; restAt = clock + 0.1; }
        } else {
          if (finger && steering) goal = finger;
          else if (!show && quiet > AUTO_AFTER) {
            const bud = BUDS[Math.max(0, woken.findIndex((at) => !at))];
            goal = { x: bud.x * side + 22 * Math.sin(clock * 5), y: bud.y - 20 + 18 * Math.cos(clock * 4.2) };
          } else if (show) goal = { x: FROG.wide * 0.78 + 12 * Math.sin(clock * 1.9), y: FROG.head - 74 + 12 * Math.sin(clock * 2.6) };
          else goal = { x: -30 + 24 * Math.sin(clock * 2.1), y: -128 + 14 * Math.cos(clock * 2.7) };
          const pull = finger ? 150 : 40;
          const drag = finger ? 17 : 8;
          speed.x += ((goal.x - pos.x) * pull - speed.x * drag) * dt;
          speed.y += ((goal.y - pos.y) * pull - speed.y * drag) * dt;
          pos.x += speed.x * dt;
          pos.y += speed.y * dt;
        }
        if (show && !still && restAt && clock > restAt && !finger) {
          steering = false;
          trick();
        }

        const next = flying
          ? { mood: flight.mood, waving: flight.waving, prop: flight.prop, flipped: flight.flipped, flapping: flight.flapping }
          : { mood: (lights > 3 || show ? 'grin' : 'happy') as CompanionMood, waving: false, prop: null, flipped: false, flapping: true };
        const key = Object.values(next).join();
        if (key !== faceKey) {
          faceKey = key;
          setFace(next);
        }

        const depth = flying ? flight.depth : 1;
        const loose = !flying || (flight.flapping && !flight.prop);
        const moved = Math.hypot(speed.x, speed.y);
        if (loose) trail.push({ x: pos.x, y: pos.y, age: 0 });
        while (trail.length && trail[0].age > TRAIL_LIFE) trail.shift();
        for (const dot of trail) dot.age += dt;
        if (loose && Math.random() < dt * (14 + moved * 0.08)) {
          motes.push({ x: pos.x + (Math.random() - 0.5) * 24, y: pos.y + 18, vx: (Math.random() - 0.5) * 26, vy: 10 + Math.random() * 26, age: 0, life: 0.6 + Math.random() * 0.8, size: 3 + Math.random() * 5 });
        }
        if (done && Math.random() < dt * 9) {
          motes.push({ x: (Math.random() - 0.5) * 380, y: 40 + Math.random() * 170, vx: (Math.random() - 0.5) * 16, vy: -18 - Math.random() * 26, age: 0, life: 2.4 + Math.random() * 2, size: 3.5 + Math.random() * 4 });
        }

        disco += (Number(discoOn && flying) - disco) * follow(5, dt);
        night += (Number(((discoOn || dimmed) && flying) || !!tracing) * 0.62 - night) * follow(5, dt);
        BUDS.forEach((bud, index) => {
          const node = buds.current[index];
          const x = bud.x * side;
          const near = Math.hypot(pos.x - x, pos.y + 18 - bud.y);
          if (!woken[index] && near < 58 && clock > 0.3) wake(index, clock);
          const since = clock - woken[index];
          const beat = disco * 0.12 * Math.max(0, Math.sin(clock * 9 + index));
          const jolt = woken[index] ? 0.32 * swing(since, 4.6, 13) + beat : 0;
          place(node, sx(x), sy(bud.y) + 3 * Math.sin(clock * 1.5 + index), 3 * Math.sin(clock * 1.1 + index * 2), unit * (1 + jolt * 0.6), unit * (1 - jolt * 0.4));
          if (woken[index] && !still) {
            shockwave(front, sx(x), sy(bud.y), 84 * unit, since, 0.7, '#ffe9a8');
            stamp(back, rose, sx(x), sy(bud.y), (120 + 14 * Math.sin(clock * 2 + index) + 90 * disco) * unit, undefined, 0.8 * easeOut(since / 0.4));
          }
        });

        place(seat.current, sx(0), sy(SEAT.y), 0, unit * SEAT.scale);
        FRIENDS.forEach((friend, index) => {
          const node = friends.current[index];
          if (!node) return;
          const canvas = node.children[0] as HTMLCanvasElement;
          const bubble = node.children[1] as HTMLElement;
          if (!printed[index]) printed[index] = drawCachedFrogStamp(canvas, friend.look);
          if (!joined[index] && friendsAt && printed[index] && clock > friendsAt + index * FRIEND.each) {
            joined[index] = clock;
            loved[index] = clock + 0.35;
            playPop(index + 2);
            hapticTick();
          }
          const here = !!joined[index] && printed[index];
          node.style.visibility = here ? 'visible' : 'hidden';
          if (!here) return;
          const rise = still ? 1 : spring(clock - joined[index], 6, 11);
          const hop = clock - cheered[index];
          const jump = hop > 0 && hop < 0.84 ? Math.abs(Math.sin((hop / 0.42) * Math.PI)) * (hop < 0.42 ? 1 : 0.55) : 0;
          const land = 0.12 * swing(hop - 0.42, 9, 18);
          const breath = 0.014 * Math.sin(clock * 2.3 + index * 2);
          place(node, sx(friend.x * side), sy(friend.y + 84 * (1 - rise) - 26 * jump), 0, unit);
          canvas.style.transform = `rotate(${(friend.tilt + 3.5 * Math.sin(clock * 1.6 + index * 2.4)).toFixed(2)}deg) scale(${(1 - breath + land - 0.05 * jump).toFixed(4)}, ${(1 + breath - land + 0.07 * jump).toFixed(4)})`;
          const talk = clock - loved[index];
          const open = still ? 1 : talk > 0 && talk < FRIEND.bubble ? spring(talk, 9, 15) * clamp((FRIEND.bubble - talk) / 0.16) : 0;
          bubble.style.visibility = open > 0.01 ? 'inherit' : 'hidden';
          bubble.style.transform = `rotate(${(index ? 7 : -7) + 4 * Math.sin(clock * 4)}deg) scale(${(Math.max(0.01, open) * (1 + 0.07 * Math.max(0, Math.sin(talk * 9)))).toFixed(3)})`;
        });
        level += (lights / BUDS.length - level) * follow(3, dt);
        if (done) level += (1 - level) * follow(4, dt);
        stage.light(level * (done ? 1 : 0.55));

        for (let i = 0; i < 34; i += 1) {
          const x = ((i * 97) % 100) / 100 * stage.width;
          const y = ((i * 61 + 7) % 46) / 100 * stage.height;
          back.globalAlpha = 0.25 + 0.5 * Math.max(0, Math.sin(clock * (1 + (i % 5) * 0.3) + i * 1.9));
          back.fillStyle = '#e8f4ff';
          drawStar(back, x, y, 2 + (i % 4));
        }
        back.globalAlpha = 1;

        const light = { x: sx(pos.x), y: sy(pos.y + 18 * depth) };
        front.globalCompositeOperation = 'lighter';
        if (disco > 0.02) {
          const reach = Math.hypot(stage.width, stage.height) * 0.72;
          for (let i = 0; i < 8; i += 1) {
            const angle = clock * 0.9 + (i / 8) * TAU;
            const fade = front.createRadialGradient(light.x, light.y, 0, light.x, light.y, reach);
            fade.addColorStop(0, RAINBOW[i % 4]);
            fade.addColorStop(1, `${RAINBOW[i % 4]}00`);
            front.globalAlpha = 0.34 * disco;
            front.fillStyle = fade;
            front.beginPath();
            front.moveTo(light.x, light.y);
            front.arc(light.x, light.y, reach, angle - 9 * RAD, angle + 9 * RAD);
            front.fill();
          }
        }
        for (let n = drawings.length - 1; n >= 0; n -= 1) {
          const drawing = drawings[n];
          const fade = drawing.gone ? 1 - (clock - drawing.gone) / 0.5 : 1;
          if (fade <= 0) { drawings.splice(n, 1); continue; }
          const shown = Math.round(smooth(clamp((clock - drawing.from) / drawing.seconds)) * POINTS);
          if (shown < 1) continue;
          const whole = shown === POINTS;
          const beat = whole ? 1 + 0.03 * Math.max(0, Math.sin((clock - drawing.from) * 5.2)) : 1;
          const middle = SEAT.y;
          const ink = front.createLinearGradient(sx(-150), 0, sx(150), 0);
          ink.addColorStop(0, drawing.tint[0]);
          ink.addColorStop(1, drawing.tint[1]);
          for (const [width, alpha, color] of [[27, 0.13, ink], [14, 0.4, ink], [5, 1, '#fff6da']] as const) {
            front.globalAlpha = alpha * fade;
            front.lineWidth = width * unit;
            front.strokeStyle = color;
            front.beginPath();
            for (let i = 0; i <= shown; i += 1) front.lineTo(sx(drawing.points[i].x * beat), sy(middle + (drawing.points[i].y - middle) * beat));
            front.stroke();
          }
        }
        for (const [width, alpha, color] of [[34, 0.1, '#ffb52e'], [17, 0.24, '#ffd35c'], [6, 0.9, '#fffbe6']] as const) {
          front.strokeStyle = color;
          for (let i = 1; i < trail.length; i += 1) {
            const k = 1 - trail[i].age / TRAIL_LIFE;
            if (k <= 0 || trail[i].age - trail[i - 1].age < -0.09) continue;
            front.globalAlpha = alpha * k;
            front.lineWidth = Math.max(0.5, width * unit * k);
            front.beginPath();
            front.moveTo(sx(trail[i - 1].x), sy(trail[i - 1].y + 16));
            front.lineTo(sx(trail[i].x), sy(trail[i].y + 16));
            front.stroke();
          }
        }
        const shine = flying ? flight.bright : 0;
        const seen = flying ? flight.veil : 1;
        stamp(front, warm, light.x, light.y, (150 * depth + 10 * Math.sin(clock * 9) + 420 * shine) * unit, undefined, (0.42 + 0.5 * shine) * seen);
        for (let i = motes.length - 1; i >= 0; i -= 1) {
          const mote = motes[i];
          mote.age += dt;
          if (mote.age > mote.life) { motes.splice(i, 1); continue; }
          mote.x += mote.vx * dt;
          mote.y += mote.vy * dt;
          const glint = Math.sin((mote.age / mote.life) * Math.PI);
          stamp(front, warm, sx(mote.x), sy(mote.y), mote.size * 4 * unit, undefined, glint * 0.8);
          front.globalAlpha = glint;
          front.fillStyle = '#fffbe0';
          drawStar(front, sx(mote.x), sy(mote.y), mote.size * unit);
        }
        front.globalAlpha = 1;
        front.globalCompositeOperation = 'source-over';
        sparks.step(front, dt);

        const shade = veil.current?.getContext('2d');
        if (shade) {
          const w = Math.round(stage.width * VEIL);
          const h = Math.round(stage.height * VEIL);
          if (shade.canvas.width !== w || shade.canvas.height !== h) { shade.canvas.width = w; shade.canvas.height = h; }
          shade.setTransform(VEIL, 0, 0, VEIL, 0, 0);
          shade.globalCompositeOperation = 'source-over';
          shade.clearRect(0, 0, stage.width, stage.height);
          shade.globalAlpha = Math.max(0.86 * (1 - level * (done ? 1 : 0.5)), done ? night : 0);
          shade.fillStyle = '#020a1c';
          shade.fillRect(0, 0, stage.width, stage.height);
          shade.globalCompositeOperation = 'destination-out';
          for (let twice = 0; twice < 2; twice += 1) stamp(shade, hole, light.x, light.y, (330 + 500 * shine) * unit * Math.max(1, depth * 0.7));
          stamp(shade, hole, sx(0), sy(SEAT.y + 24), 420 * unit, 340 * unit, done ? 0.9 : 0.45);
          BUDS.forEach((bud, index) => {
            if (woken[index]) stamp(shade, hole, sx(bud.x * side), sy(bud.y), 250 * unit * easeOut((clock - woken[index]) / 0.5), undefined, 0.95);
          });
        }

        const drift = clamp(speed.x / (finger ? 420 : 260), -1, 1);
        facing += (drift - facing) * follow(9, dt);
        if (fly.current && body.current && turn.current) {
          const wide = unit * depth / DETAIL;
          place(fly.current, sx(pos.x), sy(pos.y) - (flying ? 0.1 * FLY * depth * unit : 0) + (flying ? 0 : 4 * Math.sin(clock * 5) * unit), 0, wide);
          fly.current.style.zIndex = flying && !flight.front ? '1' : '7';
          fly.current.style.opacity = seen.toFixed(3);
          const squash = flying ? flight.squash : 0;
          body.current.style.transform = `scale(${1 + squash * 0.14}, ${1 - squash * 0.2})`;
          const lean = flying ? flight.tilt * flight.turn + flight.lean + flight.roll : facing * 14;
          turn.current.style.transform = `rotate(${lean.toFixed(2)}deg)`;
          turn.current.style.setProperty('--look', (flying ? -flight.turn : facing).toFixed(2));
          turn.current.style.setProperty('--look-y', (flying ? flight.lookUp : 0).toFixed(2));
        }
      },
    };
  };

  const calm = <div className="absolute inset-0"><FrogSnapshot indices={look} width="100%" height="100%" visualOffsetY={0} /></div>;
  return (
    <World slot={slot} mood="firefly" hint={hint} make={make} label="A golden firefly lights up the pond, draws with light and does tricks around your frog">
      <div ref={seat} className={styles.seat}>
        <LilyPadArt className={styles.pad} />
        <div className={styles.frog}>
          <Frog ref={frog} indices={look} width="100%" height="100%" visualOffsetY={0} placeholder={calm} />
        </div>
      </div>
      {FRIENDS.map((friend, index) => (
        <div key={index} ref={(node) => { friends.current[index] = node; }} className={styles.friend} style={{ width: FRIEND.width, height: FRIEND.height }}>
          <canvas />
          <span className={styles.bubble} data-right={friend.x > 0 || undefined}>
            <svg viewBox="-17 -17 34 33"><path d={HEART} fill="#ff5d83" /></svg>
          </span>
        </div>
      ))}
      {BUDS.map((bud, index) => (
        <span key={index} ref={(node) => { buds.current[index] = node; }} className={styles.bud} style={{ width: bud.size }}>
          <svg viewBox="-60 -66 120 92" strokeLinecap="round" strokeLinejoin="round" overflow="visible">
            <ellipse cy="10" rx="54" ry="13" fill="#88ce5c" stroke="#224735" strokeWidth="3.5" />
            <PondLotus open={lit[index]} />
          </svg>
        </span>
      ))}
      <canvas ref={veil} className={styles.veil} />
      <span ref={fly} className={styles.fly}>
        <span ref={body} className={styles.body}>
          <span ref={turn} className={styles.turn}>
            {face.prop === 'puff' && <CompanionProp name="puff" flip={false} />}
            <Firefly size={FLY * DETAIL} mood={face.mood} waving={face.waving} holding={face.prop === 'puff'} flapping={face.flapping} />
            {face.prop === 'plane' && <CompanionProp name="plane" flip={face.flipped} />}
          </span>
        </span>
      </span>
      {sparkles.map((spark) => (
        <CompanionSparkle key={spark.key} kind={spark.kind} x={spark.x} y={spark.y} unit={FLY} scale={spark.scale} flip={spark.flip}
          onDone={() => setSparkles((list) => list.filter((one) => one.key !== spark.key))} />
      ))}
    </World>
  );
}
