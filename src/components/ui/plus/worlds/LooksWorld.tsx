'use client';

import { useRef, useState } from 'react';
import { drawRays, drawStar, PackParticles } from '@/components/ui/packs/packFx';
import { playEquip, playGolden, playNotch, playPop, playSuccess } from '@/lib/catchSounds';
import { hapticCelebrate, hapticImpact, hapticTick } from '@/lib/haptics';
import { drawCachedFrogStamp, warmFrogStamps } from '@/lib/frogStampEngine';
import { PLUS_PERKS } from '@/lib/plusPaywall';
import { riveDevicePixelRatio } from '@/lib/riveLoader';
import { LilyPadArt } from '../PondArt';
import { sampleLooks } from './samples';
import { World, type Stage, type Touch, type WorldProps } from './World';
import { clamp, easeOut, follow, glowOf, lerp, place, RAD, shockwave, smooth, stamp, swing, TAU, wobble } from './motion';
import worldStyles from './World.module.css';
import styles from './LooksWorld.module.css';

const FREE = Number(PLUS_PERKS.looks.free);
const FROG = { x: 0, y: -80 };
const GRID = { y: 90, gap: 63, row: 70 };
const FIRST = 0.7;
const FLIP = 0.3;
const TWIRL = 0.5;
const PACE = sampleLooks.map((_, i) => (i ? Math.max(0.24, 0.62 - (i - 1) * 0.045) : FIRST));
const PATIENCE = 1.4;
const BIG = { width: 300, height: 326 };
const SMALL = { width: 76, height: 82 };
const SHARPEST = 2.5;

export function LooksWorld({ slot, onDone }: WorldProps) {
  const [count, setCount] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const frog = useRef<HTMLCanvasElement>(null);
  const faces = useRef<Array<HTMLCanvasElement | null>>([]);
  const photos = useRef<Array<HTMLDivElement | null>>([]);
  const pad = useRef<HTMLDivElement>(null);
  const number = useRef<HTMLDivElement>(null);

  const make = (still: boolean) => {
    const total = sampleLooks.length;
    const sparks = new PackParticles();
    const spot = glowOf('#ffffff');
    const gold = glowOf('#ffd75e');
    const saved: number[] = sampleLooks.map(() => (still ? -9 : 0));
    let worn = still ? total - 1 : -1;
    let wearing = still ? total - 1 : -1;
    let changed = -9;
    let next = 0;
    let done = still;
    let finished = still ? -9 : 0;
    let heat = still ? 1 : 0;
    let last: Stage | null = null;
    let time = 0;
    let touched = -1;
    let due = FIRST;
    let shown = -1;
    let cancel = () => {};
    const printed = sampleLooks.map(() => false);
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const ready = (index: number) => drawCachedFrogStamp(probe, sampleLooks[index]);

    if (still) {
      setCount(total);
      onDone();
    }
    const cell = (index: number) => ({ x: ((index % 6) - 2.5) * GRID.gap, y: GRID.y + Math.floor(index / 6) * GRID.row });
    const change = (index: number, quiet = false) => {
      wearing = index;
      changed = time;
      if (last) sparks.confetti(last.x + FROG.x * last.unit, last.y + FROG.y * last.unit, index < FREE ? ['#ffffff', '#c9b8ff'] : ['#ffd75e', '#ffffff', '#c9b8ff'], last.unit * 0.72);
      if (quiet) return;
      playEquip();
      hapticImpact();
    };
    const choose = (point: Touch) => {
      if (!last || !done) return;
      const x = (point.x - last.x) / last.unit;
      const y = (point.y - last.y) / last.unit;
      const column = Math.round(x / GRID.gap + 2.5);
      const row = Math.round((y - GRID.y) / GRID.row);
      if (row >= 0 && row < 2 && column >= 0 && column < 6) {
        const index = row * 6 + column;
        if (index === touched) return;
        touched = index;
        saved[index] = time;
        change(index);
        playPop(column + row);
      } else if (y < GRID.y - 60 && touched === -1) {
        touched = -2;
        change((wearing + 1) % total);
      }
    };
    return {
      resize({ unit }: Stage) {
        const scale = unit * Math.min(SHARPEST, riveDevicePixelRatio());
        for (const [canvas, box] of [[frog.current, BIG], ...faces.current.map((face) => [face, SMALL] as const)] as const) {
          if (!canvas) continue;
          canvas.width = Math.round(box.width * scale);
          canvas.height = Math.round(box.height * scale);
        }
        shown = -1;
        printed.fill(false);
        cancel();
        cancel = warmFrogStamps(sampleLooks, Math.round(BIG.height * scale));
      },
      stop() {
        cancel();
        if (frog.current) frog.current.width = 0;
      },
      down(point: Touch) { touched = -1; choose(point); },
      move(point: Touch) { choose(point); },
      frame(dt: number, clock: number, stage: Stage) {
        last = stage;
        time = clock;
        const { unit, back, front } = stage;
        const sx = (x: number) => stage.x + x * unit;
        const sy = (y: number) => stage.y + y * unit;
        if (!done && next < total && clock > due && (ready(next) || clock > due + PATIENCE)) {
          change(next, next > 0 && next % 2 === 1);
          next += 1;
          due = clock + PACE[Math.min(next, total - 1)];
        }
        const since = clock - changed;
        if (since > FLIP * 0.42 && worn !== wearing) {
          worn = wearing;
          if (!done && !saved[worn]) {
            saved[worn] = clock;
            setCount(worn + 1);
            playPop(worn);
            playNotch();
            hapticTick();
          }
        }
        if (!done && saved.every(Boolean) && since > 0.7) {
          done = true;
          finished = clock;
          playGolden();
          playSuccess();
          hapticCelebrate();
          sparks.confetti(sx(0), sy(FROG.y), ['#ffd75e', '#ff9d3c', '#ffffff', '#c9b8ff'], unit * 1.2);
          setHint('Tap a look');
          onDone();
        }
        const have = saved.filter(Boolean).length;
        heat += (clamp((have - FREE) / (total - FREE)) - heat) * follow(3, dt);
        stage.light(smooth(heat));

        drawRays(back, { x: sx(0), y: sy(FROG.y + 30), reach: Math.hypot(stage.width, stage.height), turn: clock * 9 * RAD, color: heat > 0.5 ? '#ffe08a' : '#b79bff', power: 0.16 + 0.34 * heat });
        back.globalCompositeOperation = 'lighter';
        for (const [side, color] of [[-1, '#ff9fe0'], [1, '#8fd0ff'], [0, '#fff3c4']] as const) {
          const swingAt = side * 160 + 40 * Math.sin(clock * 1.3 + side * 2);
          const beam = back.createLinearGradient(0, 0, 0, sy(FROG.y + 150));
          beam.addColorStop(0, `${color}88`);
          beam.addColorStop(1, `${color}08`);
          back.fillStyle = beam;
          back.globalAlpha = 0.55 + 0.4 * Math.max(0, 1 - since / 0.3);
          back.beginPath();
          back.moveTo(sx(swingAt) - 12 * unit, 0);
          back.lineTo(sx(swingAt) + 12 * unit, 0);
          back.lineTo(sx(side * 12) + 112 * unit, sy(FROG.y + 138));
          back.lineTo(sx(side * 12) - 112 * unit, sy(FROG.y + 138));
          back.fill();
        }
        back.globalAlpha = 1;
        back.globalCompositeOperation = 'source-over';
        stamp(back, heat > 0.4 ? gold : spot, sx(0), sy(FROG.y + 128), 380 * unit, 110 * unit, 0.55);

        const k = clamp(since / FLIP);
        const bounce = swing(since - FLIP * 0.6, 7, 18);
        const twirl = Math.cos(smooth(k) * TAU * TWIRL * 2);
        const settle = done ? 0.012 * Math.sin(clock * 2.6) : 0;
        if (frog.current && worn >= 0) {
          if (shown !== worn && drawCachedFrogStamp(frog.current, sampleLooks[worn])) shown = worn;
          const hop = 34 * Math.sin(Math.min(1, k) * Math.PI);
          frog.current.style.visibility = shown === -1 ? 'hidden' : 'visible';
          place(frog.current, sx(FROG.x), sy(FROG.y - hop - 24 * bounce), 4 * Math.sin(k * TAU), unit * (Math.abs(twirl) * 0.92 + 0.08) * (1 - 0.13 * bounce), unit * (1 + 0.15 * bounce + settle + 0.1 * Math.sin(k * Math.PI)));
        }
        place(pad.current, sx(FROG.x), sy(FROG.y + 122), 0, unit * (1 + 0.06 * bounce), unit * (1 - 0.1 * bounce));
        if (k < 1) {
          front.strokeStyle = '#fff';
          for (let i = 0; i < 5; i += 1) {
            const angle = clock * 22 + i * 1.3;
            front.globalAlpha = 0.6 * Math.sin(k * Math.PI);
            front.lineWidth = (3 + (i % 3) * 2) * unit;
            front.beginPath();
            front.ellipse(sx(0), sy(FROG.y - 90 + i * 46), (118 + (i % 2) * 20) * unit, 22 * unit, 0, angle, angle + 1.7);
            front.stroke();
          }
          front.globalAlpha = 1;
        }

        saved.forEach((at, index) => {
          const node = photos.current[index];
          const to = cell(index);
          if (!at) {
            back.globalAlpha = 0.5;
            back.strokeStyle = index < FREE ? 'rgba(255,255,255,.7)' : 'rgba(255,215,94,.75)';
            back.lineWidth = 2.4 * unit;
            back.setLineDash([6 * unit, 6 * unit]);
            back.beginPath();
            back.roundRect(sx(to.x - 28), sy(to.y - 32), 56 * unit, 64 * unit, 15 * unit);
            back.stroke();
            back.setLineDash([]);
            back.globalAlpha = 1;
          }
          if (!node) return;
          const face = faces.current[index];
          if (at && face && !printed[index]) printed[index] = drawCachedFrogStamp(face, sampleLooks[index]);
          node.style.visibility = at && printed[index] ? 'visible' : 'hidden';
          if (!at) return;
          const t = clock - at;
          const flight = done ? 1 : clamp(t / 0.3);
          const run = smooth(flight);
          const active = done && index === wearing;
          const jump = 0.24 * swing(done ? t : t - 0.3, 7, 20);
          const x = lerp(FROG.x, to.x, run);
          const y = lerp(FROG.y, to.y, flight * flight) - 40 * Math.sin(flight * Math.PI);
          const beat = done && !still ? 0.05 * Math.max(0, Math.sin(clock * 2.4 - index * 0.5)) ** 5 : 0;
          node.style.zIndex = flight < 1 ? '7' : '4';
          place(node, sx(x), sy(y - (active ? 6 : 0)), (1 - run) * (index % 2 ? 50 : -50), unit * lerp(2.6, 1, run) * (1 + jump + beat + (active ? 0.12 : 0)), unit * lerp(2.6, 1, run) * (1 - jump + beat + (active ? 0.12 : 0)));
          if (t > 0.3 && t - dt <= 0.3 && !done) sparks.confetti(sx(to.x), sy(to.y), index < FREE ? ['#fff'] : ['#ffd75e', '#ffffff'], unit * 0.3);
        });
        const flash = done ? 0 : Math.max(0, 1 - (clock - changed - FLIP * 0.42) / 0.14) * Number(since > FLIP * 0.42);
        if (flash > 0) stamp(front, spot, sx(0), sy(FROG.y), 520 * unit, undefined, 0.6 * flash);
        shockwave(front, sx(0), sy(FROG.y), 300 * unit, clock - finished, 0.6, '#fff0b0');
        if (done) {
          front.fillStyle = '#ffe9a0';
          for (let i = 0; i < 9; i += 1) {
            const glint = Math.max(0, Math.sin(clock * 2.1 + i * 2.4)) ** 3;
            front.globalAlpha = glint;
            drawStar(front, sx(Math.cos(i * 2.2) * (130 + (i % 3) * 22)), sy(FROG.y + Math.sin(i * 1.7) * 110), (7 + (i % 3) * 4) * unit * easeOut(glint));
          }
          front.globalAlpha = 1;
        }
        sparks.step(front, dt);
        if (number.current) {
          number.current.style.visibility = have ? 'visible' : 'hidden';
          const at = clock - Math.max(...saved);
          place(number.current, sx(138), sy(FROG.y - 88), 8 + 10 * wobble(at, 7, 18) * Number(!done), unit * (1 + 0.4 * swing(at, 7, 17) * Number(!done)) * (1 + 0.3 * swing(clock - finished, 5, 14)));
        }
      },
    };
  };

  return (
    <World slot={slot} mood="looks" hint={hint} make={make} label="The frog changes through twelve outfits, and each one is saved as a look">
      <div ref={pad} className={styles.pad}><LilyPadArt /></div>
      <canvas ref={frog} className={styles.look} />
      {sampleLooks.map((_, index) => (
        <div key={index} ref={(node) => { photos.current[index] = node; }} className={styles.photo} data-own={index < FREE || undefined}>
          <canvas ref={(node) => { faces.current[index] = node; }} />
        </div>
      ))}
      <div ref={number} className={`${worldStyles.big} ${styles.count}`}><i data-text={count}>{count}</i></div>
    </World>
  );
}
