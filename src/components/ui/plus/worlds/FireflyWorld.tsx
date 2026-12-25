'use client';

import { useRef, useState } from 'react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { PondLotus } from '@/components/ui/PondLotus';
import { CompanionProp } from '@/components/ui/companion/CompanionProp';
import { CompanionSparkle } from '@/components/ui/companion/CompanionSparkle';
import { Firefly } from '@/components/ui/companion/Firefly';
import { shapes, type ShapeName } from '@/components/ui/companion/tricks';
import { drawStar, flashProof, PackParticles } from '@/components/ui/packs/packFx';
import { playFlyLand, playGolden, playPop, playSuccess, playThwip } from '@/lib/catchSounds';
import { CompanionFlight, type CompanionMood, type CompanionProp as PropName, type CompanionSpark, type Point } from '@/lib/companion/flight';
import type { FrogEmote } from '@/lib/frogEmotes';
import type { FrogStampIndices } from '@/lib/frogStampEngine';
import { hapticCelebrate, hapticImpact, hapticTick } from '@/lib/haptics';
import { sampleLooks } from './samples';
import { World, type Stage, type Touch, type WorldProps } from './World';
import { clamp, easeOut, follow, glowOf, lerp, place, RAD, shockwave, smooth, stamp, swing, TAU } from './motion';
import styles from './FireflyWorld.module.css';

const POND = { src: '/plus/pond-night.webp', width: 393, height: 701.7, middle: 194.9, frog: 347, shore: -92, floor: 150, cast: 228 };
const LOTUSES = [
  { x: -137, y: 149, size: 60, near: true },
  { x: 139, y: 153, size: 62, near: true },
  { x: -58, y: -66, size: 42 },
  { x: 62, y: -70, size: 40 },
];
const PADS = [
  { x: 0.4, y: 101.4, wide: 117, tall: 38.9, rim: 6 },
  { x: -105.2, y: 6.4, wide: 68.6, tall: 22.6, rim: 4 },
  { x: 112.4, y: 6.4, wide: 68.6, tall: 22.6, rim: 4 },
];
const FRIENDS: Array<{ x: number; look: FrogStampIndices }> = [
  { x: -105.3, look: { ...sampleLooks[8], skin: 2 } },
  { x: 111.6, look: { ...sampleLooks[4], skin: 1 } },
];
const FRIEND = { width: 114, height: 128.3, y: -29.4, head: -36 };
const SPOTS = [
  { x: LOTUSES[0].x, size: LOTUSES[0].size, y: LOTUSES[0].y - 24, reach: 62, water: LOTUSES[0].y + 3, ring: 104 },
  { x: FRIENDS[0].x, size: 0, y: FRIEND.head - 6, reach: 54, water: PADS[1].y + 4, ring: 124 },
  { x: LOTUSES[2].x, size: LOTUSES[2].size, y: LOTUSES[2].y - 24, reach: 40, water: LOTUSES[2].y + 2, ring: 58 },
  { x: LOTUSES[3].x, size: LOTUSES[3].size, y: LOTUSES[3].y - 24, reach: 40, water: LOTUSES[3].y + 2, ring: 56 },
  { x: FRIENDS[1].x, size: 0, y: FRIEND.head - 6, reach: 54, water: PADS[2].y + 4, ring: 124 },
  { x: LOTUSES[1].x, size: LOTUSES[1].size, y: LOTUSES[1].y - 24, reach: 62, water: LOTUSES[1].y + 3, ring: 110 },
];
const LOTUS_SPOT = [0, 5, 2, 3];
const FRIEND_SPOT = [1, 4];
const FROG = { width: 205, height: 230.6, y: 37.3, wide: 149, head: 28.3, floor: 110.6, belly: 44 };
const DRAW = FROG.wide * 0.0059;
const HUG = { grow: 1.14, tip: 152, half: 154, tall: 284 };
const STAR = { falls: 0.3, lands: 0.92, from: { x: 210, y: -390 }, to: { x: 0, y: -104 } };
const BOW = 2.1;
const CHEERS: FrogEmote[] = ['love', 'celebrate', 'loveHeartbeat', 'tada', 'jump', 'loveShy'];
const AUTO_AFTER = 0.7;
const TRAIL_LIFE = 0.95;
const FLY = 92;
const DETAIL = 2;
const POINTS = 110;
const VEIL = 0.22;
const DARK = 0.84;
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

function view(stage: Stage): Stage {
  const floor = stage.bottom - 20;
  const unit = Math.min(
    Math.max(stage.width / POND.width, floor / (POND.frog + POND.floor), (stage.height - floor) / (POND.height - POND.frog - POND.floor)),
    Math.max(0.5, (stage.room - 20) / POND.cast),
  );
  return { ...stage, unit, x: stage.width / 2, y: floor - POND.floor * unit };
}

const ring = (ink: CanvasRenderingContext2D, x: number, y: number, reach: number, age: number, life: number, color: string, width: number) => {
  if (age <= 0 || age >= life) return;
  const k = age / life;
  ink.globalAlpha = (1 - k) ** 1.5;
  ink.strokeStyle = color;
  ink.lineWidth = width * (1 - k * 0.6);
  ink.beginPath();
  ink.ellipse(x, y, reach * easeOut(k), reach * easeOut(k) * 0.34, 0, 0, TAU);
  ink.stroke();
  ink.globalAlpha = 1;
};

function outline(name: ShapeName, grow = 0) {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', shapes[name].around);
  const length = path.getTotalLength();
  return Array.from({ length: POINTS + 1 }, (_, i) => {
    const point = path.getPointAtLength((i / POINTS) * length);
    return { x: (point.x - 220) * DRAW, y: FROG.floor + (point.y - 211) * DRAW };
  }).map(({ x, y }, _, all) => (grow ? { x: x * grow, y: HUG.tip + (y - Math.max(...all.map((point) => point.y))) * grow } : { x, y }));
}

const snapshot = (look: FrogStampIndices) => <div className="absolute inset-0"><FrogSnapshot indices={look} width="100%" height="100%" visualOffsetY={0} /></div>;

export function FireflyWorld({ slot, onDone, look }: WorldProps & { look: FrogStampIndices }) {
  const [lit, setLit] = useState<boolean[]>(() => SPOTS.map(() => false));
  const [face, setFace] = useState<{ mood: CompanionMood; waving: boolean; prop: PropName | null; flipped: boolean; flapping: boolean }>(
    { mood: 'happy', waving: false, prop: null, flipped: false, flapping: true });
  const [sparkles, setSparkles] = useState<Spark[]>([]);
  const [hint, setHint] = useState<string | null>(null);
  const fly = useRef<HTMLSpanElement>(null);
  const body = useRef<HTMLSpanElement>(null);
  const turn = useRef<HTMLSpanElement>(null);
  const pond = useRef<HTMLImageElement>(null);
  const seat = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLCanvasElement>(null);
  const frog = useRef<FrogHandle>(null);
  const lotuses = useRef<Array<HTMLSpanElement | null>>([]);
  const seats = useRef<Array<HTMLDivElement | null>>([]);
  const friends = useRef<Array<FrogHandle | null>>([]);

  const make = (still: boolean) => {
    const warm = glowOf('#ffe27a');
    const rose = glowOf('#ff8fc0');
    const hole = glowOf('#ffffff');
    const sparks = new PackParticles();
    const trail: Dot[] = [];
    const motes: Mote[] = [];
    const drawings: Drawing[] = [];
    const woken: number[] = SPOTS.map(() => (still ? -9 : 0));
    let pos: Point = { ...STAR.from };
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
    const ripples: Array<{ x: number; y: number; at: number; reach: number }> = [];
    const cheers: Array<{ friend: number; at: number; emote: FrogEmote }> = [];
    let landed = still ? -9 : 0;
    let stirred = 0;
    let hinted = still;
    let cheer = 0;
    let turnOf = 0;
    let heartReach = HUG.grow;
    let nest: Point = STAR.to;
    let bow = BOW;
    let bowAt = STAR.to.y;
    let side = POND.middle;
    const tuck = ({ x, size }: { x: number; size: number }) => clamp(x, size / 2 + 8 - side, side - size / 2 - 8);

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
          FRIENDS.forEach((_, friend) => cheers.push({ friend, at: time + 0.1 + friend * 0.16, emote: 'celebrate' }));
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
      setLit(SPOTS.map(() => true));
      setHint(null);
      pos = { ...STAR.to };
      onDone();
    }

    const local = (point: Touch) => (last ? { x: (point.x - last.x) / last.unit, y: (point.y - last.y) / last.unit - 34 } : point);
    const clearDrawings = () => { for (const drawing of drawings) if (!drawing.gone) drawing.gone = time; };
    const trace = (name: ShapeName) => {
      clearDrawings();
      const shape = shapes[name];
      const points = outline(name, done ? 0 : heartReach);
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
      turnOf = (turnOf + 1) % FRIENDS.length;
      cheer += 1;
      cheers.push({ friend: turnOf, at: time + 1, emote: CHEERS[cheer % CHEERS.length] });
      restAt = 0;
      setSparkles([]);
      setHint('Tap for a trick');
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
      ripples.push({ x: tuck(SPOTS[index]), y: SPOTS[index].water, at: clock, reach: SPOTS[index].ring });
      const friend = FRIEND_SPOT.indexOf(index);
      if (friend >= 0) {
        cheers.push({ friend, at: clock, emote: 'surprised' });
        if (last) sparks.confetti(last.x + SPOTS[index].x * last.unit, last.y + SPOTS[index].y * last.unit, ['#ffd75e', '#ffffff'], last.unit * 0.5);
      }
      if (count === 3) frog.current?.fireEmote('celebrate');
      if (count === SPOTS.length) {
        setHint(null);
        trace('heart');
      }
    };
    return {
      resize(room: Stage) {
        const { unit, x, y, width } = view(room);
        const roof = (room.top - y) / unit;
        side = width / 2 / unit;
        heartReach = Math.min(HUG.grow, (side - 12) / HUG.half, (HUG.tip - roof - 12) / HUG.tall);
        nest = { x: 0, y: Math.max(STAR.to.y, roof + FLY * 0.56) };
        bow = clamp((FROG.head + 70 - roof) / FLY, 1.25, BOW);
        bowAt = Math.max(nest.y, roof + FLY * 0.56 * bow);
        if (still) drawings.splice(0, drawings.length, { points: outline('heart', heartReach), tint: shapes.heart.tint, from: -9, seconds: 1, gone: 0 });
        const art = pond.current;
        if (!art) return;
        art.toggleAttribute('data-small', POND.width * unit < width - 1);
        art.style.width = `${POND.width * unit + 2}px`;
        art.style.height = `${POND.height * unit + 2}px`;
        art.style.transform = `translate3d(${x - POND.middle * unit - 1}px, ${y - POND.frog * unit - 1}px, 0)`;
      },
      down(point: Touch) {
        finger = local(point);
        quiet = 0;
        if (!show) steering = true;
        if (finger.y + 34 > POND.shore + 20) ripples.push({ x: finger.x, y: finger.y + 34, at: time, reach: 90 });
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
      frame(dt: number, clock: number, room: Stage) {
        const stage = view(room);
        last = stage;
        time = clock;
        const { unit, back, front } = stage;
        const sx = (x: number) => stage.x + x * unit;
        const sy = (y: number) => stage.y + y * unit;
        if (landed) quiet += dt;
        const lights = woken.filter(Boolean).length;
        for (let i = cheers.length - 1; i >= 0; i -= 1) {
          if (clock < cheers[i].at) continue;
          friends.current[cheers[i].friend]?.fireEmote(cheers[i].emote, done ? { soft: true } : undefined);
          cheers.splice(i, 1);
        }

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
              FRIENDS.forEach((_, friend) => cheers.push({ friend, at: clock + 0.3 + friend * 0.3, emote: friend ? 'loveHeartbeat' : 'love' }));
              onDone();
            } else {
              const drawing = drawings[drawings.length - 1];
              for (let i = 0; i < POINTS; i += 9) sparks.sparks(sx(drawing.points[i].x), sy(drawing.points[i].y), unit * 1.3);
              frog.current?.fireEmote(traceNext ? 'tada' : 'love');
              FRIENDS.forEach((_, friend) => cheers.push({ friend, at: clock + friend * 0.2, emote: 'tada' }));
            }
          }
        } else if (!landed) {
          const k = clamp((clock - STAR.falls) / (STAR.lands - STAR.falls));
          pos = { x: lerp(STAR.from.x, nest.x, k), y: lerp(STAR.from.y, bowAt, k ** 1.5) };
          if (k >= 1) {
            landed = clock;
            quiet = -1.15;
            speed = { x: 0, y: 0 };
            playGolden();
            hapticCelebrate();
            sparks.confetti(sx(pos.x), sy(pos.y), ['#ffd75e', '#fff6da', '#ffb52e'], unit);
            ripples.push({ x: 0, y: PADS[0].y + 5, at: clock, reach: 210 }, { x: 0, y: PADS[0].y + 5, at: clock + 0.16, reach: 260 });
            frog.current?.fireEmote('surprised');
          }
        } else if (still) {
          pos = { ...nest };
        } else if (show && !steering && !restAt) {
          flying = true;
          flight.step(dt);
          pos = { ...flight.pos };
          if (capAt && clock > capAt) { capAt = 0; restAt = clock + 0.1; }
        } else {
          if (finger && steering) goal = finger;
          else if (!show && quiet > AUTO_AFTER) {
            const spot = SPOTS[Math.max(0, woken.findIndex((at) => !at))];
            goal = { x: tuck(spot) + 16 * Math.sin(clock * 5), y: spot.y - 16 + 14 * Math.cos(clock * 4.2) };
          } else if (show) goal = { x: 12 * Math.sin(clock * 1.9), y: nest.y + 10 * Math.sin(clock * 2.6) };
          else goal = { x: nest.x + 14 * Math.sin((clock - landed) * 2.1), y: (clock - landed < 1.25 ? bowAt : nest.y) + 10 * Math.sin((clock - landed) * 2.7) };
          const pull = finger ? 150 : 40;
          const drag = finger ? 17 : 8;
          speed.x += ((goal.x - pos.x) * pull - speed.x * drag) * dt;
          speed.y += ((goal.y - pos.y) * pull - speed.y * drag) * dt;
          const edge = stage.width / 2 / unit - 36;
          pos.x = clamp(pos.x + speed.x * dt, -edge, edge);
          pos.y += speed.y * dt;
        }
        if (show && !still && restAt && clock > restAt && !finger) {
          steering = false;
          trick();
        }

        const bowing = !still && !show && clock - landed < 1.25 && !finger;
        const next = flying
          ? { mood: flight.mood, waving: flight.waving, prop: flight.prop, flipped: flight.flipped, flapping: flight.flapping }
          : { mood: (lights > 2 || show || bowing ? 'grin' : 'happy') as CompanionMood, waving: bowing && !!landed, prop: null, flipped: false, flapping: true };
        const key = Object.values(next).join();
        if (key !== faceKey) {
          faceKey = key;
          setFace(next);
        }

        if (landed && !still) stirred += ((bowing ? bow : 1) - stirred) * follow(bowing ? 11 : 6, dt);
        const swell = still ? 1 : landed ? stirred + (bowing ? 0.5 * swing(clock - landed, 5, 14) : 0) : 0;
        if (landed && !hinted && quiet > -0.1 && !show) {
          hinted = true;
          setHint('Drag the light');
        }
        const depth = flying ? flight.depth : swell;
        const loose = !flying || (flight.flapping && !flight.prop);
        const moved = Math.hypot(speed.x, speed.y);
        if (loose) trail.push({ x: pos.x, y: pos.y, age: 0 });
        while (trail.length && trail[0].age > TRAIL_LIFE) trail.shift();
        for (const dot of trail) dot.age += dt;
        if (loose && Math.random() < dt * (14 + moved * 0.08)) {
          motes.push({ x: pos.x + (Math.random() - 0.5) * 24, y: pos.y + 18, vx: (Math.random() - 0.5) * 26, vy: 10 + Math.random() * 26, age: 0, life: 0.6 + Math.random() * 0.8, size: 3 + Math.random() * 5 });
        }
        if (done && motes.length < 46 && Math.random() < dt * 13) {
          const lotus = LOTUSES[Math.floor(Math.random() * LOTUSES.length)];
          const home = Math.random() < 0.6 ? lotus : { x: (Math.random() - 0.5) * 380, y: 40 + Math.random() * 150 };
          motes.push({ x: home.x + (Math.random() - 0.5) * 30, y: home.y - 14, vx: (Math.random() - 0.5) * 26, vy: -16 - Math.random() * 26, age: 0, life: 3 + Math.random() * 3, size: 3 + Math.random() * 3.5 });
        }

        disco += (Number(discoOn && flying) - disco) * follow(5, dt);
        night += (Number(((discoOn || dimmed) && flying) || !!tracing) * 0.62 - night) * follow(5, dt);
        SPOTS.forEach((spot, index) => {
          if (woken[index] || !landed || clock - landed < 0.5 || Math.hypot(pos.x - tuck(spot), pos.y + 14 - spot.y) > spot.reach) return;
          wake(index, clock);
        });
        LOTUSES.forEach((lotus, index) => {
          const since = clock - woken[LOTUS_SPOT[index]];
          const on = !!woken[LOTUS_SPOT[index]];
          const beat = disco * 0.12 * Math.max(0, Math.sin(clock * 9 + index));
          const jolt = on ? 0.3 * swing(since, 4.6, 13) + beat : 0;
          place(lotuses.current[index], sx(tuck(lotus)), sy(lotus.y) + (lotus.near ? 3 : 0) * Math.sin(clock * 1.3 + index) * unit, (lotus.near ? 2.5 : 1) * Math.sin(clock * 1.1 + index * 2), unit * (1 + jolt * 0.6), unit * (1 - jolt * 0.4));
          if (!on) return;
          const glow = still ? 1 : easeOut(since / 0.5);
          stamp(back, rose, sx(tuck(lotus)), sy(lotus.y - lotus.size * 0.14), lotus.size * (2 + 0.16 * Math.sin(clock * 2 + index) + 1.1 * disco) * unit, undefined, 0.85 * glow);
          stamp(back, warm, sx(tuck(lotus)), sy(lotus.y + lotus.size * 0.22), lotus.size * 1.5 * unit, lotus.size * 0.5 * unit, 0.6 * glow);
        });
        place(seat.current, sx(0), sy(FROG.y), 0, unit);
        FRIENDS.forEach((friend, index) => place(seats.current[index], sx(friend.x), sy(FRIEND.y), 0, unit));
        level += (lights / SPOTS.length - level) * follow(3, dt);
        if (done) level += (1 - level) * follow(3, dt);

        for (let i = ripples.length - 1; i >= 0; i -= 1) {
          const ripple = ripples[i];
          if (clock - ripple.at > 1.5) { ripples.splice(i, 1); continue; }
          ring(back, sx(ripple.x), sy(ripple.y), ripple.reach * unit, clock - ripple.at, 1.5, '#ffe9a8', 3.6 * unit);
        }

        const light = { x: sx(pos.x), y: sy(pos.y + 18 * depth) };
        const glimmer = landed ? 1 : 0.5;
        const shine = flying ? flight.bright : 0;
        const water = Math.max(POND.shore + 14, pos.y + 78);
        back.fillStyle = '#ffdf7a';
        for (let i = 0; i < 9; i += 1) {
          const y = water + i * 17;
          if (y > 235) break;
          const wide = (40 - i * 2.6) * (0.62 + 0.38 * Math.sin(clock * 5.4 + i * 1.8)) * (1 + shine);
          back.globalAlpha = 0.36 * glimmer * (1 - i / 9);
          back.beginPath();
          back.ellipse(sx(pos.x + 5 * Math.sin(clock * 3.1 + i * 1.3)), sy(y), wide * unit, 2.7 * unit, 0, 0, TAU);
          back.fill();
        }
        back.globalAlpha = 1;
        back.globalCompositeOperation = 'destination-out';
        for (const pad of PADS) {
          for (const drop of [0, pad.rim]) {
            back.beginPath();
            back.ellipse(sx(pad.x), sy(pad.y + drop), pad.wide * unit, pad.tall * unit, 0, 0, TAU);
            back.fill();
          }
        }
        back.globalCompositeOperation = 'source-over';
        back.globalAlpha = 1;
        for (let i = 0; i < 16; i += 1) {
          const x = ((i * 97 + 13) % 100) / 100 * stage.width;
          const y = sy(-POND.frog + 14 + ((i * 61 + 7) % 100) * 1.5);
          back.globalAlpha = 0.75 * Math.max(0, Math.sin(clock * (0.9 + (i % 5) * 0.24) + i * 1.9)) ** 3;
          back.fillStyle = '#f2f4ff';
          drawStar(back, x, y, (2.4 + (i % 3) * 1.3) * unit);
        }
        back.globalAlpha = 1;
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
          const middle = FROG.belly;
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
        const seen = flying ? flight.veil : 1;
        stamp(front, warm, light.x, light.y, (landed ? 150 * depth + 10 * Math.sin(clock * 9) + 420 * shine : 90) * unit, undefined, (landed ? 0.42 + 0.5 * shine : 1) * seen);
        if (!landed && clock > STAR.falls) {
          front.globalAlpha = 1;
          front.fillStyle = '#fffbe6';
          drawStar(front, light.x, light.y, 17 * unit);
        }
        if (landed && !still && clock - landed < 0.5) stamp(front, warm, light.x, light.y, (160 + 420 * easeOut((clock - landed) / 0.5)) * unit, undefined, 0.8 * (1 - (clock - landed) / 0.5));
        for (let i = motes.length - 1; i >= 0; i -= 1) {
          const mote = motes[i];
          mote.age += dt;
          if (mote.age > mote.life) { motes.splice(i, 1); continue; }
          mote.x += mote.vx * dt;
          mote.y += mote.vy * dt;
          const glint = Math.sin((mote.age / mote.life) * Math.PI);
          const wild = mote.life > 2.4;
          const blink = wild ? glint * (0.45 + 0.55 * Math.sin(mote.age * 4.2 + mote.size * 9)) : glint;
          if (wild) mote.vx += Math.sin(mote.age * 2.3 + mote.size * 5) * 30 * dt;
          if (blink <= 0) continue;
          stamp(front, warm, sx(mote.x), sy(mote.y), mote.size * (wild ? 6 : 4) * unit, undefined, blink * 0.8);
          front.globalAlpha = blink;
          front.fillStyle = '#fffbe0';
          if (wild) {
            front.beginPath();
            front.arc(sx(mote.x), sy(mote.y), mote.size * 0.42 * unit, 0, TAU);
            front.fill();
          } else drawStar(front, sx(mote.x), sy(mote.y), mote.size * unit);
        }
        front.globalAlpha = 1;
        front.globalCompositeOperation = 'source-over';
        sparks.step(front, dt);

        const ink = veil.current?.getContext('2d');
        if (ink) {
          const shade = flashProof(ink);
          const w = Math.round(stage.width * VEIL);
          const h = Math.round(stage.height * VEIL);
          if (shade.canvas.width !== w || shade.canvas.height !== h) { shade.canvas.width = w; shade.canvas.height = h; }
          shade.setTransform(VEIL, 0, 0, VEIL, 0, 0);
          shade.globalCompositeOperation = 'source-over';
          shade.clearRect(0, 0, stage.width, stage.height);
          shade.globalAlpha = Math.max(DARK * (1 - level * (done ? 1 : 0.42)), done ? night : 0);
          shade.fillStyle = '#04091f';
          shade.fillRect(0, 0, stage.width, stage.height);
          shade.globalCompositeOperation = 'destination-out';
          for (let twice = 0; twice < 2; twice += 1) stamp(shade, hole, light.x, light.y, ((landed ? 330 : 150) + 500 * shine) * unit * Math.max(1, depth * 0.7));
          stamp(shade, hole, sx(0), sy(FROG.belly + 20), 400 * unit, 320 * unit, done ? 0.9 : landed ? 0.5 : 0.24);
          SPOTS.forEach((spot, index) => {
            if (woken[index]) stamp(shade, hole, sx(tuck(spot)), sy(spot.y + 16), (still ? 1 : easeOut((clock - woken[index]) / 0.5)) * 270 * unit, undefined, 0.95);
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

  return (
    <World slot={slot} mood="firefly" hint={hint} make={make} label="A golden firefly lights up the pond, draws with light and does tricks around your frog">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={pond} src={POND.src} alt="" draggable={false} className={styles.pond} />
      {LOTUSES.map((lotus, index) => (
        <span key={index} ref={(node) => { lotuses.current[index] = node; }} className={styles.lotus} data-near={lotus.near} style={{ width: lotus.size }}>
          <svg viewBox="-60 -66 120 92" strokeLinecap="round" strokeLinejoin="round" overflow="visible">
            <ellipse cy="5" rx="44" ry="9" fill="#0a2c52" opacity=".42" />
            <g transform="translate(0 7) scale(1 -.62)" opacity=".22"><PondLotus open={lit[LOTUS_SPOT[index]]} /></g>
            <PondLotus open={lit[LOTUS_SPOT[index]]} />
          </svg>
        </span>
      ))}
      {FRIENDS.map((friend, index) => (
        <div key={index} ref={(node) => { seats.current[index] = node; }} className={styles.friend} style={{ width: FRIEND.width, height: FRIEND.height }}>
          <Frog ref={(handle) => { friends.current[index] = handle; }} indices={friend.look} width="100%" height="100%" visualOffsetY={0} pokeable={false} placeholder={snapshot(friend.look)} />
        </div>
      ))}
      <div ref={seat} className={styles.seat} style={{ width: FROG.width, height: FROG.height }}>
        <Frog ref={frog} indices={look} width="100%" height="100%" visualOffsetY={0} placeholder={snapshot(look)} />
      </div>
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
