'use client';

import { useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { drawRays, drawStar, drawTwinkles, PackParticles } from '@/components/ui/packs/packFx';
import { playMilestone, playNotch, playPackReveal, playPop, playSuccess } from '@/lib/catchSounds';
import { hapticCelebrate, hapticHeavy, hapticTick } from '@/lib/haptics';
import { packSrc, packTierForColor } from '@/lib/packs/tiers';
import { prizeName } from '@/lib/plusPaywall';
import type { Prize } from '@/lib/plus/rewards';
import { PrizeArt } from '../PrizeArt';
import { samplePrizes } from './samples';
import { World, type Stage, type Touch, type WorldProps } from './World';
import { clamp, easeOut, follow, glowOf, lerp, place, RAD, seeded, shockwave, spring, stamp, swing, TAU, wobble } from './motion';
import worldStyles from './World.module.css';
import styles from './LeapWorld.module.css';

const HOMES = [
  [{ x: 0, y: -18, size: 262 }],
  [{ x: -86, y: -88, size: 192 }, { x: 84, y: 60, size: 188 }],
  [{ x: -94, y: -96, size: 174 }, { x: 98, y: -52, size: 164 }, { x: -20, y: 78, size: 172 }],
];
const GOAL_Y = -30;
const FILL = 1.35;
const BURST = FILL + 0.45;
const SCATTER = 0.26;
const AUTO_AFTER = 2.7;
const AUTO_GAP = 0.85;

type Drop = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number };
type Fizz = { x: number; y: number; size: number; pace: number; phase: number; gone: number };

export function LeapWorld({ slot, onDone, prizes }: WorldProps & { prizes: Prize[] }) {
  const [shown] = useState(() => {
    const real = prizes.filter(({ reward }) => reward.type !== 'FLIES' || reward.amount !== 0);
    return (real.length ? real : samplePrizes).slice(0, HOMES.length);
  });
  const [hint, setHint] = useState<string | null>(null);
  const nodes = useRef<Array<HTMLDivElement | null>>([]);
  const labels = useRef<Array<HTMLSpanElement | null>>([]);
  const goal = useRef<HTMLDivElement>(null);
  const homes = HOMES[shown.length - 1];

  const make = (still: boolean) => {
    const sparks = new PackParticles();
    const random = seeded(41);
    const glow = glowOf('#bffff0');
    const sun = glowOf('#ffe08a');
    const drops: Drop[] = [];
    const fizz: Fizz[] = Array.from({ length: 24 }, () => ({ x: random() * 2 - 1, y: random(), size: 9 + random() * 27, pace: 0.07 + random() * 0.11, phase: random() * 9, gone: 0 }));
    const popped: number[] = shown.map(() => (still ? -9 : 0));
    const poke = shown.map(() => ({ x: 0, y: 0, at: -9 }));
    let burst = still ? -9 : 0;
    let notch = 0;
    let combo = 0;
    let next = BURST + AUTO_AFTER;
    let finished = still ? -9 : 0;
    let heat = still ? 1 : 0;
    let last: Stage | null = null;
    let time = 0;
    if (still) onDone();

    const splash = (x: number, y: number, size: number, count: number) => {
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * TAU + Math.random() * 0.3;
        const push = size * (1.6 + Math.random() * 2.6);
        drops.push({ x: x + Math.cos(angle) * size * 0.46, y: y + Math.sin(angle) * size * 0.46, vx: Math.cos(angle) * push, vy: Math.sin(angle) * push - size * 0.7, age: 0, life: 0.5 + Math.random() * 0.5, size: size * (0.018 + Math.random() * 0.04) });
      }
    };
    const spot = (index: number, clock: number) => {
      const home = homes[index];
      const t = still ? 9 : clock - BURST - index * 0.16;
      const rise = spring(t, 4.4, 4.6);
      return {
        x: home.x + 9 * Math.sin(clock * 1.1 + index * 2.1) + 60 * Math.sin(t * 3 + index) * Math.exp(-2.4 * Math.max(0, t)),
        y: lerp(430, home.y, rise) + 8 * Math.sin(clock * 1.5 + index * 1.7), size: home.size, up: t > 0,
      };
    };
    const pop = (index: number, clock: number) => {
      if (popped[index] || !last) return;
      const at = spot(index, clock);
      popped[index] = clock;
      next = clock + AUTO_GAP;
      splash(at.x, at.y, at.size, 34);
      sparks.confetti(last.x + at.x * last.unit, last.y + at.y * last.unit, ['#ffd75e', '#9dffe9', '#ffffff'], last.unit * 0.85);
      playPop(index * 2 + 1);
      playPackReveal(index ? 'epic' : 'rare');
      hapticHeavy();
      if (popped.every(Boolean)) {
        finished = clock + 0.55;
        setHint(null);
      }
    };
    const touch = (point: Touch, tapped: boolean) => {
      if (!last) return;
      const x = (point.x - last.x) / last.unit;
      const y = (point.y - last.y) / last.unit;
      shown.forEach((_, index) => {
        const at = spot(index, time);
        if (!popped[index] && time > BURST + 0.7 && Math.hypot(at.x - x, at.y - y) < at.size * 0.52) pop(index, time);
        else if (popped[index] && tapped && Math.hypot(at.x - x, at.y - y) < at.size * 0.46) {
          poke[index] = { x: 0, y: 0, at: time };
          playPop(3);
          hapticTick();
          sparks.confetti(point.x, point.y, ['#ffd75e', '#ffffff'], last!.unit * 0.4);
        }
      });
      for (const bubble of fizz) {
        if (bubble.gone) continue;
        const bx = bubble.x * last.width * 0.5;
        const by = bubble.y * last.height - last.y;
        if (Math.hypot(point.x - last.x - bx, point.y - last.y - by) < bubble.size * last.unit * 0.5 + 16) {
          bubble.gone = time;
          combo += 1;
          splash(bx / last.unit, by / last.unit, bubble.size, 9);
          playPop(combo % 8);
          hapticTick();
        }
      }
    };
    const paintBubble = (ink: CanvasRenderingContext2D, x: number, y: number, size: number, clock: number, phase: number, alpha: number, jelly: number) => {
      const radius = size / 2;
      ink.save();
      ink.translate(x, y);
      ink.globalAlpha = alpha;
      ink.beginPath();
      const steps = size > 90 ? 48 : 20;
      for (let i = 0; i <= steps; i += 1) {
        const a = (i / steps) * TAU;
        const r = radius * (1 + jelly * (0.5 * Math.sin(a * 2 + clock * 3.1 + phase) + 0.35 * Math.sin(a * 3 - clock * 2.3 + phase)));
        ink.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ink.closePath();
      const skin = ink.createRadialGradient(-radius * 0.2, -radius * 0.25, radius * 0.2, 0, 0, radius);
      skin.addColorStop(0, 'rgba(255,255,255,.04)');
      skin.addColorStop(0.72, 'rgba(180,255,245,.13)');
      skin.addColorStop(0.9, 'rgba(255,190,235,.36)');
      skin.addColorStop(1, 'rgba(255,255,255,.72)');
      ink.fillStyle = skin;
      ink.fill();
      ink.lineWidth = Math.max(1, radius * 0.035);
      ink.strokeStyle = 'rgba(255,255,255,.85)';
      ink.stroke();
      ink.lineWidth = Math.max(1.4, radius * 0.085);
      ink.strokeStyle = 'rgba(255,255,255,.88)';
      ink.beginPath();
      ink.arc(0, 0, radius * 0.8, Math.PI * 1.08, Math.PI * 1.36);
      ink.stroke();
      ink.beginPath();
      ink.arc(0, 0, radius * 0.8, Math.PI * 1.45, Math.PI * 1.49);
      ink.stroke();
      ink.globalAlpha = alpha * 0.5;
      ink.lineWidth = Math.max(1, radius * 0.05);
      ink.beginPath();
      ink.arc(0, 0, radius * 0.84, Math.PI * 0.16, Math.PI * 0.36);
      ink.stroke();
      ink.restore();
    };
    return {
      down(point: Touch) { touch(point, true); },
      move(point: Touch) { touch(point, false); },
      frame(dt: number, clock: number, stage: Stage) {
        last = stage;
        time = clock;
        const { unit, back, front } = stage;
        const sx = (x: number) => stage.x + x * unit;
        const sy = (y: number) => stage.y + y * unit;

        const entrance = still ? 1 : easeOut(clock / 0.45);
        heat += (Number(!!finished && clock > finished) - heat) * follow(4, dt);
        stage.light(heat);
        back.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 5; i += 1) {
          const x = stage.width * (0.08 + i * 0.22) + 26 * Math.sin(clock * 0.5 + i);
          const beam = back.createLinearGradient(0, 0, 0, stage.height * 0.85);
          beam.addColorStop(0, 'rgba(190,255,236,.2)');
          beam.addColorStop(1, 'rgba(190,255,236,0)');
          back.fillStyle = beam;
          back.globalAlpha = entrance * (0.54 + 0.46 * Math.sin(clock * 0.9 + i * 1.7));
          back.beginPath();
          back.moveTo(x - 14, 0);
          back.lineTo(x + 26, 0);
          back.lineTo(x + 150, stage.height);
          back.lineTo(x + 20, stage.height);
          back.fill();
        }
        back.globalAlpha = 1;
        back.globalCompositeOperation = 'source-over';
        if (finished && clock > finished) {
          drawRays(back, { x: sx(0), y: sy(0), reach: Math.hypot(stage.width, stage.height), turn: clock * 8 * RAD, color: '#ffe9a0', power: 0.42 * clamp((clock - finished) / 0.4) });
          if (clock - dt <= finished) {
            hapticCelebrate();
            playSuccess();
            sparks.confetti(sx(0), sy(0), ['#ffd75e', '#9dffe9', '#ffffff'], unit * 1.25);
            onDone();
          }
        }

        const rush = burst > 0 ? Math.exp(-1.6 * (clock - burst)) : 0;
        for (const bubble of fizz) {
          bubble.y -= bubble.pace * dt * (1 + rush * 9);
          if (bubble.y < -0.06 || (bubble.gone && clock - bubble.gone > 0.5)) Object.assign(bubble, { y: 1.06, x: Math.random() * 2 - 1, gone: 0 });
          if (bubble.gone) continue;
          paintBubble(back, sx(0) + (bubble.x + 0.02 * Math.sin(clock * 2 + bubble.phase)) * stage.width * 0.5, bubble.y * stage.height, bubble.size * unit, clock, bubble.phase, 0.62 * entrance, 0.05);
        }

        const charge = still ? 1 : easeOut(clamp((clock - 0.25) / FILL));
        const scatter = burst ? clamp((clock - burst) / SCATTER) : 0;
        if (scatter < 1) {
          const ticks = Math.floor(charge * 12);
          if (ticks > notch) { notch = ticks; playNotch(); hapticTick(); }
          const grow = (1 + 0.05 * Math.sin(clock * 6) * charge + 0.16 * clamp((clock - FILL - 0.2) / 0.25)) * (1 + 0.5 * easeOut(scatter));
          const radius = 98 * unit * grow * easeOut(clock / 0.3);
          stamp(back, charge > 0.98 ? sun : glow, sx(0), sy(GOAL_Y), 380 * unit * grow, undefined, (0.3 + 0.4 * charge) * (1 - scatter));
          back.globalAlpha = 1 - scatter;
          for (const [width, color, part] of [[30, '#04333d', 1], [22, '#0d5f66', 1], [22, '#ffc02e', charge], [8, '#fff0a8', charge]] as const) {
            back.lineWidth = width * unit;
            back.strokeStyle = color;
            back.beginPath();
            back.arc(sx(0), sy(GOAL_Y), radius, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.001, part));
            back.stroke();
          }
          const tip = -Math.PI / 2 + TAU * charge;
          back.fillStyle = '#fff';
          drawStar(back, sx(0) + Math.cos(tip) * radius, sy(GOAL_Y) + Math.sin(tip) * radius, 22 * unit, clock * 3);
          back.globalAlpha = 1;
          if (charge < 0.99 && Math.random() < dt * 60) sparks.sparks(sx(0) + Math.cos(tip) * radius, sy(GOAL_Y) + Math.sin(tip) * radius, unit);
          if (goal.current) {
            goal.current.style.visibility = 'visible';
            goal.current.style.opacity = (1 - scatter).toFixed(3);
            place(goal.current, sx(0), sy(GOAL_Y), 5 * Math.sin(clock * 3), unit * grow * easeOut(clock / 0.3));
          }
          if (!burst && clock > BURST) {
            burst = clock;
            playMilestone();
            hapticHeavy();
            splash(0, GOAL_Y, 210, 46);
            sparks.confetti(sx(0), sy(GOAL_Y), ['#ffd75e', '#9dffe9', '#ffffff'], unit * 1.1);
          }
        } else if (goal.current) goal.current.style.visibility = 'hidden';
        if (burst > 0) shockwave(front, sx(0), sy(GOAL_Y), 380 * unit, clock - burst, 0.7, '#d8fff4', 114 * unit);

        if (burst > 0 && clock > BURST + 1 && clock - dt <= BURST + 1 && popped.every((at) => !at)) setHint(shown.length > 1 ? 'Pop them!' : 'Pop it!');
        if (burst > 0 && clock > next) {
          const index = popped.findIndex((at) => !at);
          if (index >= 0) pop(index, clock);
        }

        shown.forEach((_, index) => {
          const node = nodes.current[index];
          const label = labels.current[index];
          if (!node || !label) return;
          const at = spot(index, clock);
          const since = popped[index] ? clock - popped[index] : -1;
          const open = since >= 0;
          const hit = clock - poke[index].at;
          const wave = 0.16 * swing(hit, 6, 18);
          node.style.visibility = at.up ? 'visible' : 'hidden';
          const inside = at.size * 0.6;
          const loose = spring(since, 6, 14);
          const grown = lerp(0.94 + 0.05 * Math.sin(clock * 2 + index), 1.22, loose) + 0.3 * swing(since, 7, 14);
          const x = sx(at.x);
          const y = sy(at.y - (open ? 10 * easeOut(since / 0.3) : 0));
          if (open) {
            stamp(back, sun, x, y, at.size * 1.75 * unit, undefined, 0.75 * easeOut(since / 0.25));
            shockwave(front, x, y, at.size * 0.92 * unit, since, 0.5, '#e6fff8', at.size * 0.5 * unit);
          }
          node.style.width = `${inside}px`;
          node.style.height = `${inside}px`;
          place(node, x, y, lerp(11, 5, loose) * Math.sin(clock * 1.7 + index * 2) + 16 * swing(since, 5, 13), unit * grown * (1 + wave), unit * grown * (1 - wave));
          if (at.up && !open) paintBubble(front, x, y, at.size * unit * (1 + 0.02 * Math.sin(clock * 2.6 + index)), clock, index * 2, 1, 0.035 + 0.05 * Math.exp(-1.3 * Math.max(0, clock - BURST - 0.4)));
          label.style.visibility = open && since > 0.16 ? 'visible' : 'hidden';
          const drop = Math.max(0, since - 0.16);
          if (!open) return;
          const width = label.offsetWidth * unit * 0.86;
          place(label, clamp(x, width / 2 + 6, stage.width - width / 2 - 6), y + at.size * 0.45 * unit, (index % 2 ? 3 : -3) + 9 * wobble(drop, 6, 15), 0.86 * unit * (1 + 0.5 * wobble(drop, 7, 17)) * easeOut(drop / 0.1));
          if (open && since > 0.5) drawTwinkles(front, { box: { x: x - inside * 0.5 * unit, y: y - inside * 0.6 * unit, width: inside * unit, height: inside * 1.1 * unit }, unit: unit * 0.8, time: clock + index * 3, power: clamp((since - 0.5) / 0.5) });
        });

        front.fillStyle = '#e2fff8';
        for (let i = drops.length - 1; i >= 0; i -= 1) {
          const drop = drops[i];
          drop.age += dt;
          if (drop.age > drop.life) { drops.splice(i, 1); continue; }
          drop.vy += 620 * dt;
          drop.vx *= Math.exp(-1.6 * dt);
          drop.x += drop.vx * dt;
          drop.y += drop.vy * dt;
          front.globalAlpha = 0.9 * (1 - (drop.age / drop.life) ** 2);
          front.beginPath();
          front.arc(sx(drop.x), sy(drop.y), drop.size * unit * (1 - 0.4 * (drop.age / drop.life)), 0, TAU);
          front.fill();
        }
        front.globalAlpha = 1;
        sparks.step(front, dt);
      },
    };
  };

  return (
    <World slot={slot} mood="leap" hint={hint} make={make} label="The weekly goal bursts into bubbles, each with an extra gift inside">
      <div ref={goal} className={styles.goal}><Icon name="leap" size={112} /></div>
      {shown.map((prize, index) => (
        <div key={index} ref={(node) => { nodes.current[index] = node; }} className={styles.prize}>
          {prize.item?.slot === 'container'
            /* eslint-disable-next-line @next/next/no-img-element */
            ? <img src={packSrc(packTierForColor(prize.item.riveIndex))} alt="" draggable={false} className={styles.pack} />
            : <PrizeArt live prize={prize} className={styles.art} />}
        </div>
      ))}
      {shown.map((prize, index) => (
        <span key={index} ref={(node) => { labels.current[index] = node; }} className={styles.label}>
          <span className={worldStyles.ribbon}><Icon name="frogPlus" size={36} />{prizeName(prize)}</span>
        </span>
      ))}
    </World>
  );
}
