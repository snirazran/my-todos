'use client';

import { useRef, useState } from 'react';
import { Check } from 'lucide-react';
import Fly from '@/components/ui/fly';
import { PrizeSticker } from '@/components/ui/win/PrizeSticker';
import { drawBeams, drawRays, drawStar, PackParticles } from '@/components/ui/packs/packFx';
import { playFlyLand, playGolden, playPop, playSuccess, playTaskDone, playThwip } from '@/lib/catchSounds';
import { hapticCelebrate, hapticHeavy, hapticImpact, hapticTick } from '@/lib/haptics';
import { World, type Stage, type Touch, type WorldProps } from './World';
import { clamp, easeOut, follow, glowOf, lerp, place, RAD, shockwave, smooth, stamp, swing, TAU } from './motion';
import worldStyles from './World.module.css';
import styles from './QuestWorld.module.css';

const FLIES = [1, 2, 2];
const TOTAL = FLIES.reduce((sum, n) => sum + n, 0) * 2;
const TILE_Y = 146;
const TILE_GAP = 124;
const HOOP = { y: -8, rx: 112, ry: 30 };
const COUNT_Y = -128;
const AUTO_AFTER = 1.9;
const AUTO_GAP = 1.5;
const RISE = 0.62;
const LIVE = 92;

type Bug = { row: number; index: number; born: number; x: number; y: number; vx: number; vy: number; gold: boolean; seat: number; size: number };

export function QuestWorld({ slot, onDone }: WorldProps) {
  const [done, setDone] = useState<boolean[]>(() => FLIES.map(() => false));
  const [count, setCount] = useState(0);
  const [hint, setHint] = useState<string | null>('Tap a quest!');
  const tiles = useRef<Array<HTMLDivElement | null>>([]);
  const number = useRef<HTMLDivElement>(null);
  const badge = useRef<HTMLSpanElement>(null);
  const source = useRef<HTMLSpanElement>(null);

  const make = (still: boolean) => {
    const sparks = new PackParticles();
    const gold = glowOf('#ffd75e');
    const mint = glowOf('#7dffd8');
    const tapped: number[] = FLIES.map(() => (still ? -9 : 0));
    const waiting: Bug[] = FLIES.flatMap((n, row) => Array.from({ length: n }, (_, index) => ({
      row, index, born: 0, x: 0, y: 0, vx: 0, vy: 0, gold: false, seat: 0, size: 1,
    })));
    let rising: Bug[] = [];
    const swarm: Bug[] = [];
    const waves: number[] = [];
    let finger: Touch | null = null;
    let next = AUTO_AFTER;
    let hits = 0;
    let bump = -9;
    let heat = 0;
    let finished = 0;
    let orbit = 0;
    let last: Stage | null = null;

    if (still) {
      waiting.length = 0;
      for (let i = 0; i < TOTAL; i += 1) swarm.push({ row: 0, index: 0, born: -9, x: 0, y: COUNT_Y, vx: 0, vy: 0, gold: true, seat: i, size: 1 });
      hits = TOTAL / 2;
      finished = -9;
      heat = 1;
      setDone(FLIES.map(() => true));
      setCount(TOTAL);
      setHint(null);
      onDone();
    }
    const local = (at: Touch) => ({ x: (at.x - last!.x) / last!.unit, y: (at.y - last!.y) / last!.unit });
    const perch = (bug: Bug, clock: number) => {
      const many = FLIES[bug.row];
      const x = (bug.row - 1) * TILE_GAP + (bug.index - (many - 1) / 2) * 54;
      return { x: x + 3 * Math.sin(clock * 2.3 + bug.row * 2 + bug.index), y: TILE_Y - 72 + 4 * Math.sin(clock * 3.1 + bug.index * 2 + bug.row) };
    };
    const finish = (row: number, clock: number) => {
      if (tapped[row]) return;
      tapped[row] = clock;
      next = clock + AUTO_GAP;
      setDone(tapped.map(Boolean));
      if (tapped.every(Boolean)) setHint(null);
      playTaskDone(null, tapped.filter(Boolean).length - 1);
      hapticImpact();
      for (let i = waiting.length - 1; i >= 0; i -= 1) {
        const bug = waiting[i];
        if (bug.row !== row) continue;
        Object.assign(bug, perch(bug, clock), { born: clock + 0.12 + bug.index * 0.22 });
        waiting.splice(i, 1);
        rising.push(bug);
      }
    };
    let time = 0;
    return {
      down(at: Touch) {
        const point = local(at);
        finger = point;
        const row = Math.round(point.x / TILE_GAP) + 1;
        if (point.y > TILE_Y - 104 && point.y < TILE_Y + 70 && row >= 0 && row < FLIES.length) finish(row, time);
        else if (swarm.length) { playPop(2); hapticTick(); }
      },
      move(at: Touch) { finger = local(at); },
      up() { finger = null; },
      frame(dt: number, clock: number, stage: Stage) {
        last = stage;
        time = clock;
        const { unit, back, front } = stage;
        const sx = (x: number) => stage.x + x * unit;
        const sy = (y: number) => stage.y + y * unit;
        const art = source.current?.querySelector('canvas');
        const paintBug = (ink: CanvasRenderingContext2D, x: number, y: number, size: number, lean = 0) => {
          if (!art?.width) return;
          ink.save();
          ink.translate(sx(x), sy(y));
          ink.rotate(lean);
          ink.drawImage(art, -size * unit / 2, -size * unit * 0.59, size * unit, size * unit);
          ink.restore();
        };
        if (!finished && clock > next) {
          const row = tapped.findIndex((at) => !at);
          if (row >= 0) finish(row, clock);
        }

        heat += ((finished ? 1 : hits / (TOTAL / 2) * 0.5) - heat) * follow(3.4, dt);
        stage.light(heat);
        const since = clock - bump;
        const pulse = 0.16 * swing(since, 5, 19);
        const spread = 1 + pulse;
        const hy = HOOP.y + 5 * Math.sin(clock * 1.8);

        if (finished) {
          drawRays(back, {
            x: sx(0), y: sy(COUNT_Y), reach: Math.hypot(stage.width, stage.height), turn: clock * 9 * RAD, color: '#ffe08a',
            power: 0.5 * clamp((clock - finished) / 0.4),
          });
        }
        stamp(back, heat > 0.4 ? gold : mint, sx(0), sy(hy), 330 * unit, 210 * unit, 0.5 + 0.12 * Math.sin(clock * 3));
        drawBeams(back, { x: sx(0), y: sy(hy), width: 210 * unit, reach: 190 * unit, power: 0.35 + 0.9 * Math.max(0, 1 - since / 0.5) + heat * 0.25, tint: '#ffe9a0', time: clock });

        const arc = (ink: CanvasRenderingContext2D, from: number, to: number) => {
          const rx = HOOP.rx * spread * unit;
          const ry = HOOP.ry * spread * unit;
          for (const [width, color, lift] of [[25, '#5c2b05', 1.5], [18, '#e08a0c', 0], [13, '#ffc02e', -1.5], [5, '#fff3b8', -4.5]] as const) {
            ink.strokeStyle = color;
            ink.lineWidth = width * unit;
            ink.beginPath();
            ink.ellipse(sx(0), sy(hy + lift), rx, ry, 0, from, to);
            ink.stroke();
          }
        };
        arc(back, Math.PI, TAU);
        for (let i = 0; i < 16; i += 1) {
          const k = (i / 16 + clock * 0.45) % 1;
          const angle = i * 2.4 + clock * 2.2;
          back.globalAlpha = Math.sin(k * Math.PI) * 0.8;
          back.fillStyle = '#fff3b8';
          drawStar(back, sx(Math.cos(angle) * HOOP.rx * (0.92 - k * 0.7)), sy(hy + Math.sin(angle) * HOOP.ry * (0.9 - k * 0.7) - k * 46), 5 * unit * (1 - k * 0.4));
        }
        back.globalAlpha = 1;

        for (const bug of waiting) {
          const at = perch(bug, clock);
          paintBug(front, at.x, at.y, 74);
        }
        rising = rising.filter((bug) => {
          const t = clock - bug.born;
          if (t < 0) { paintBug(front, bug.x, bug.y + 5 * easeOut(-t / 0.3), 74); return true; }
          const k = clamp(t / RISE);
          const run = k * k * (2.2 - 1.2 * k);
          const x = lerp(bug.x, (bug.index - (FLIES[bug.row] - 1) / 2) * 52, smooth(k * 1.15)) + Math.sin(k * 9 + bug.row) * 12 * (1 - k);
          const y = lerp(bug.y, hy - 4, run) + 16 * Math.sin(Math.min(1, k * 3) * Math.PI) * (k < 0.34 ? 1 : 0);
          paintBug(front, x, y, 74 + 10 * k, (x - bug.x) * 0.004);
          if (Math.random() < dt * 40) sparks.sparks(sx(x), sy(y + 14), unit * 0.8);
          if (k < 1) return true;
          hits += 1;
          bump = clock;
          waves.push(clock);
          sparks.confetti(sx(x), sy(hy), ['#ffd75e', '#7dffd8', '#fff6d0'], unit * 0.62);
          for (const way of [-1, 1]) {
            swarm.push({ row: 0, index: 0, born: clock, x: x + way * 16, y: hy - 8, vx: way * (330 + Math.random() * 90), vy: -520 - Math.random() * 120, gold: true, seat: swarm.length, size: 1 });
          }
          setCount(swarm.length);
          playFlyLand(swarm.length / 2 - 1);
          playThwip({ duration: 0.2, reach: 0.6 });
          hapticHeavy();
          if (hits === TOTAL / 2) {
            finished = clock + 0.55;
          }
          return false;
        });
        if (finished > 0 && clock >= finished && clock - dt < finished) {
          bump = clock;
          waves.push(clock);
          playSuccess();
          playGolden();
          hapticCelebrate();
          sparks.confetti(sx(0), sy(COUNT_Y), ['#ffd75e', '#ff9f2e', '#ffffff'], unit * 1.1);
          onDone();
        }

        orbit += dt * (0.9 + 2.6 * Math.max(0, 1 - since / 0.9));
        const seats = Math.max(4, swarm.length);
        for (const bug of swarm) {
          const angle = orbit + (bug.seat / seats) * TAU;
          const wide = 134 + 8 * Math.sin(clock * 1.3 + bug.seat);
          const goal = { x: Math.cos(angle) * wide, y: COUNT_Y + 6 + Math.sin(angle) * 54 + 6 * Math.sin(clock * 3 + bug.seat * 2) };
          if (still) { bug.x = goal.x; bug.y = goal.y; } else {
            const loose = clamp((clock - bug.born - 0.1) / 0.5);
            bug.vx += ((goal.x - bug.x) * 58 * loose - bug.vx * (2 + 6 * loose)) * dt;
            bug.vy += ((goal.y - bug.y) * 58 * loose - bug.vy * (2 + 6 * loose)) * dt;
            if (finger) {
              const dx = bug.x - finger.x;
              const dy = bug.y - finger.y;
              const near = Math.hypot(dx, dy) || 1;
              if (near < 110) {
                bug.vx += (dx / near) * (110 - near) * 62 * dt;
                bug.vy += (dy / near) * (110 - near) * 62 * dt;
              }
            }
            bug.x += bug.vx * dt;
            bug.y += bug.vy * dt;
          }
          const near = (Math.sin(angle) + 1) / 2;
          const born = easeOut((clock - bug.born) / 0.25);
          const size = lerp(56, 84, near) * lerp(0.7, 1, born) * (finished ? 1 + 0.05 * Math.sin(clock * 6 + bug.seat) : 1);
          const ink = near < 0.42 ? back : front;
          stamp(ink, gold, sx(bug.x), sy(bug.y), size * 1.25 * unit, undefined, 0.5);
          paintBug(ink, bug.x, bug.y, size, clamp(bug.vx / 900, -0.4, 0.4));
          if (Math.random() < dt * 5) sparks.sparks(sx(bug.x), sy(bug.y + 14), unit * 0.7);
        }

        arc(front, 0, Math.PI);
        const shine = ((clock * 0.5) % 1.6) * Math.PI;
        if (shine < Math.PI) {
          front.fillStyle = '#fff';
          front.globalAlpha = Math.sin(shine);
          drawStar(front, sx(-Math.cos(shine) * HOOP.rx * spread), sy(hy - 3 + Math.sin(shine) * HOOP.ry * spread), 15 * unit, clock);
          front.globalAlpha = 1;
        }
        for (const wave of waves) shockwave(front, sx(0), sy(wave === bump && finished ? COUNT_Y : hy), 190 * unit, clock - wave, 0.55, '#ffe9a0');
        while (waves.length > 4) waves.shift();
        sparks.step(front, dt);

        FLIES.forEach((_, row) => {
          const hit = tapped[row] ? clock - tapped[row] : -1;
          const jolt = 0.2 * swing(hit, 7, 19);
          const ready = tapped[row] || finished ? 0 : Math.max(0, Math.sin(clock * 2.4 - row * 0.9)) ** 6;
          place(tiles.current[row], sx((row - 1) * TILE_GAP), sy(TILE_Y) + jolt * 30 * unit - ready * 7 * unit, (row - 1) * 2.4, unit * (1 + jolt), unit * (1 - jolt));
        });
        place(badge.current, sx(0), sy(hy + HOOP.ry + 2), 9 * Math.sin(clock * 1.6) + 24 * swing(since, 4, 16), unit * 0.84 * (1 + pulse * 1.6));
        place(number.current, sx(0), sy(COUNT_Y), 0, unit * (1 + 0.34 * swing(since - 0.05, 6, 16)));
      },
    };
  };

  return (
    <World slot={slot} mood="quests" hint={hint} make={make} label="Flies from three quests fly through a golden ring and double, from 5 to 10">
      <span ref={source} className={worldStyles.source}><Fly size={LIVE} oversample={1.6} interactive={false} alwaysPlay ignoreIdlePause /></span>
      <div ref={number} className={worldStyles.big} style={{ fontSize: 132 }}><i data-text={count}>{count}</i></div>
      {FLIES.map((flies, row) => (
        <div key={row} ref={(node) => { tiles.current[row] = node; }} className={styles.tile} data-on={done[row] || undefined}>
          <span className={styles.check}><Check size={28} strokeWidth={4.4} aria-hidden /></span>
          Quest {row + 1}
        </div>
      ))}
      <span ref={badge} className={worldStyles.badge} style={{ visibility: 'visible', zIndex: 7 }}><PrizeSticker copies={2} /></span>
    </World>
  );
}
