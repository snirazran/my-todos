'use client';

import { useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { drawStar, PackParticles } from '@/components/ui/packs/packFx';
import { playNotch, playPackReveal, playPop, playRecording, playSuccess } from '@/lib/catchSounds';
import { hapticCelebrate, hapticHeavy, hapticImpact, hapticTick } from '@/lib/haptics';
import { useUIStore } from '@/lib/uiStore';
import { weekOrder } from '@/lib/weekStart';
import { World, type Stage, type Touch, type WorldProps } from './World';
import { clamp, easeOut, follow, glowOf, lerp, place, seeded, shockwave, smooth, spring, stamp, swing, TAU, wobble } from './motion';
import styles from './CoachWorld.module.css';

const DONE = [3, 2, 1, 3, 2, 2, 6];
const NAMES = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const BEST = 6;
const PLAN = 2;
const GAP = 52;
const CHIP = 38;
const STACK = 33;
const BASE = 136;
const ORB = { x: 0, y: -96 };
const TIP = 'You shine on Saturdays. Let’s add one small goal on Tuesday.';
const SORT = 1.9;
const DROP = 0.055;
const FLIGHT = 0.5;
const SCAN = SORT + DONE.reduce((sum, n) => sum + n, 0) * DROP + FLIGHT + 0.25;
const SWEEP = 1.15;
const FOUND = SCAN + SWEEP;
const CARD = FOUND + 0.55;
const TYPE = 1.5;
const MOVE = CARD + TYPE * 0.62;
const LAND = MOVE + 0.55;

type Chip = { day: number; row: number; x: number; y: number; vx: number; vy: number; spin: number; from: { x: number; y: number } | null; landed: boolean };

function checkChip(rim: string, light: string, main: string) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ink = canvas.getContext('2d')!;
  ink.scale(96 / 48, 96 / 48);
  ink.fillStyle = rim;
  ink.beginPath();
  ink.arc(24, 24.5, 22, 0, TAU);
  ink.fill();
  const fill = ink.createLinearGradient(0, 4, 0, 42);
  fill.addColorStop(0, light);
  fill.addColorStop(1, main);
  ink.fillStyle = fill;
  ink.beginPath();
  ink.arc(24, 22.5, 18.5, 0, TAU);
  ink.fill();
  ink.lineCap = 'round';
  ink.lineJoin = 'round';
  ink.lineWidth = 5.4;
  ink.strokeStyle = '#fff';
  ink.beginPath();
  ink.moveTo(16, 23);
  ink.lineTo(22, 29);
  ink.lineTo(32.5, 17);
  ink.stroke();
  return canvas;
}

export function CoachWorld({ slot, onDone }: WorldProps) {
  const days = weekOrder(useUIStore((state) => state.weekStartsOn));
  const [typed, setTyped] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const card = useRef<HTMLDivElement>(null);

  const make = (still: boolean) => {
    const sparks = new PackParticles();
    const random = seeded(23);
    const green = checkChip('#174d2a', '#8fe07a', '#3fae45');
    const gold = checkChip('#7a3f05', '#ffe58f', '#ffab1f');
    const glows = ['#8f7bff', '#4fd8ff', '#ff7fd0', '#7dffc9'].map(glowOf);
    const sun = glowOf('#ffe08a');
    const font = getComputedStyle(document.body).fontFamily;
    const column = (day: number) => (days.indexOf(day as never) - 3) * GAP;
    const home = (day: number, row: number) => ({ x: column(day), y: BASE - CHIP / 2 - row * STACK });
    const chips: Chip[] = DONE.flatMap((n, day) => Array.from({ length: n }, (_, row) => ({
      day, row, x: (random() - 0.5) * 360, y: -340 - random() * 220, vx: 0, vy: 0, spin: random() * TAU, from: null, landed: still,
    }))).sort((a, b) => a.row - b.row || days.indexOf(a.day as never) - days.indexOf(b.day as never));
    const struck = DONE.map(() => -9);
    let finger: Touch | null = null;
    let touched = -1;
    let scanned = -1;
    let found = still ? -9 : 0;
    let planned = still ? -9 : 0;
    let letters = 0;
    let heat = still ? 1 : 0;
    let last: Stage | null = null;
    let time = 0;
    let opened = still;
    let pulse = -9;

    if (still) {
      setTyped(TIP.length);
      onDone();
    }
    const local = (point: Touch) => ({ x: (point.x - last!.x) / last!.unit, y: (point.y - last!.y) / last!.unit });
    const strike = (point: Touch) => {
      if (!last) return;
      const at = local(point);
      if (time < SORT) { finger = at; return; }
      if (time < SCAN || at.y < -70) return;
      const index = Math.round(at.x / GAP) + 3;
      if (index < 0 || index > 6 || index === touched) return;
      touched = index;
      struck[days[index]] = time;
      playPop(index + 1);
      hapticTick();
      const top = home(days[index], DONE[days[index]]);
      sparks.confetti(last.x + top.x * last.unit, last.y + top.y * last.unit, ['#8fe07a', '#ffffff'], last.unit * 0.3);
    };
    return {
      down(point: Touch) { touched = -1; strike(point); },
      move(point: Touch) { strike(point); },
      up() { finger = null; touched = -1; },
      frame(dt: number, clock: number, stage: Stage) {
        last = stage;
        time = still ? 99 : clock;
        const now = time;
        const { unit, back, front } = stage;
        const sx = (x: number) => stage.x + x * unit;
        const sy = (y: number) => stage.y + y * unit;
        heat += (Number(now > FOUND) - heat) * follow(4, dt);
        stage.light(heat);

        for (let i = 0; i < 40; i += 1) {
          const x = ((i * 0.7549) % 1) * stage.width;
          const y = ((i * 0.5698) % 1) * stage.height;
          back.globalAlpha = 0.15 + 0.4 * Math.max(0, Math.sin(clock * (0.8 + (i % 5) * 0.3) + i));
          back.fillStyle = '#dcd6ff';
          drawStar(back, x, y, 2 + (i % 4) * 1.4);
        }
        back.globalAlpha = 1;

        const gone = smooth(clamp((now - CARD + 0.1) / 0.35));
        const orbSize = (still ? 0 : spring(clock, 5, 9)) * (1 - gone);
        const beat = 1 + 0.06 * Math.sin(clock * 3) + 0.5 * swing(now - pulse, 6, 15);
        const orb = { x: ORB.x + (finger && now < SORT ? clamp(finger.x * 0.3, -60, 60) : 0), y: ORB.y + 6 * Math.sin(clock * 1.7) };
        const aim = now < SCAN ? 0 : lerp(-3.7, 3.7, clamp((now - SCAN) / SWEEP));
        const bestAt = days.indexOf(BEST as never) - 3;
        const sweep = now > SCAN && now < CARD ? (now > FOUND ? lerp(3.7, bestAt, smooth((now - FOUND) / 0.22)) : aim) : null;
        if (sweep !== null) {
          const show = clamp((now - SCAN) / 0.15) * (1 - gone);
          const x = sx(sweep * GAP);
          const beam = back.createLinearGradient(0, sy(orb.y), 0, sy(BASE + 30));
          beam.addColorStop(0, now > FOUND ? 'rgba(255,232,150,.85)' : 'rgba(190,225,255,.8)');
          beam.addColorStop(1, now > FOUND ? 'rgba(255,214,94,.18)' : 'rgba(140,200,255,.12)');
          back.globalAlpha = show;
          back.fillStyle = beam;
          back.beginPath();
          back.moveTo(sx(orb.x) - 10 * unit, sy(orb.y));
          back.lineTo(sx(orb.x) + 10 * unit, sy(orb.y));
          back.lineTo(x + 34 * unit, sy(BASE + 30));
          back.lineTo(x - 34 * unit, sy(BASE + 30));
          back.fill();
          back.globalAlpha = 1;
          if (now <= FOUND) {
            const index = Math.round(sweep) + 3;
            if (index !== scanned && index >= 0 && index < 7) {
              scanned = index;
              struck[days[index]] = now;
              playPop(DONE[days[index]]);
              playNotch();
              hapticTick();
            }
          }
        }
        if (!found && now > FOUND + 0.2) {
          found = now;
          struck[BEST] = now;
          playPackReveal('legendary');
          hapticHeavy();
          for (let row = 0; row < DONE[BEST]; row += 1) {
            const at = home(BEST, row);
            sparks.confetti(sx(at.x), sy(at.y), ['#ffd75e', '#ffffff'], unit * 0.5);
          }
        }

        for (const day of days) {
          const x = column(day);
          const best = day === BEST && found;
          const age = now - struck[day];
          const lit = Math.max(0, 1 - age / 0.5);
          const settle = clamp((now - SORT + 0.2) / 0.4);
          back.globalAlpha = settle;
          back.fillStyle = best ? 'rgba(255,205,80,.34)' : `rgba(255,255,255,${0.08 + 0.2 * lit})`;
          back.beginPath();
          back.roundRect(sx(x - 23), sy(BASE - 6 * STACK - 12), 46 * unit, (6 * STACK + 16) * unit, 23 * unit);
          back.fill();
          back.fillStyle = best ? '#ffe08a' : '#fff';
          back.font = `800 ${17 * unit}px ${font}`;
          back.textAlign = 'center';
          back.textBaseline = 'middle';
          back.fillText(NAMES[day], sx(x), sy(BASE + 20));
          back.globalAlpha = 1;
          if (best) stamp(back, sun, sx(x), sy(BASE - 3 * STACK), 190 * unit, 380 * unit, 0.6 + 0.12 * Math.sin(clock * 4));
        }

        chips.forEach((chip, index) => {
          const start = SORT + index * DROP;
          const target = home(chip.day, chip.row);
          let size = CHIP;
          let ink = back;
          if (now < start) {
            ink = front;
            const angle = chip.spin + clock * (1.7 + (index % 4) * 0.25);
            const wide = 96 + (index % 5) * 17;
            const middle = finger ?? orb;
            const goal = { x: middle.x + Math.cos(angle) * wide, y: middle.y + 12 + Math.sin(angle) * wide * 0.62 };
            chip.vx += ((goal.x - chip.x) * 26 - chip.vx * 5) * dt;
            chip.vy += ((goal.y - chip.y) * 26 - chip.vy * 5) * dt;
            chip.x += chip.vx * dt;
            chip.y += chip.vy * dt;
            if (Math.sin(angle) < 0) { ink = back; size *= 0.86; }
          } else if (!chip.landed) {
            chip.from ??= { x: chip.x, y: chip.y };
            const k = clamp((now - start) / FLIGHT);
            const run = k * k;
            ink = front;
            chip.x = lerp(chip.from.x, target.x, smooth(k * 1.2));
            chip.y = lerp(chip.from.y, target.y, run) - 60 * Math.sin(k * Math.PI);
            size *= 1 + 0.3 * Math.sin(k * Math.PI);
            if (k >= 1) {
              chip.landed = true;
              struck[chip.day] = now;
              playPop(index % 8);
              hapticTick();
            }
          } else {
            const age = now - struck[chip.day] - chip.row * 0.035;
            chip.x = target.x;
            chip.y = target.y - Math.max(0, swing(age, 6, 15)) * (8 + chip.row * 5);
            size *= 1 + 0.13 * swing(age, 6, 18);
          }
          const shine = chip.day === BEST && found && now - found > (chip.row * 0.05);
          stamp(ink, shine ? gold : green, sx(chip.x), sy(chip.y), size * unit);
        });

        if (now > CARD && planned === 0 && now > MOVE) {
          planned = now;
          playNotch();
        }
        if (planned) {
          const from = home(BEST, DONE[BEST] - 1);
          const to = home(PLAN, DONE[PLAN]);
          const k = still ? 1 : clamp((now - MOVE) / (LAND - MOVE));
          const x = lerp(from.x, to.x, smooth(k));
          const y = lerp(from.y, to.y, k * k) - 96 * Math.sin(k * Math.PI);
          const age = now - LAND;
          if (k < 1) for (let i = 0; i < 2; i += 1) sparks.sparks(sx(x), sy(y), unit);
          if (k >= 1 && !opened) {
            opened = true;
            struck[PLAN] = now;
            hapticCelebrate();
            hapticImpact();
            playSuccess();
            sparks.confetti(sx(to.x), sy(to.y), ['#ffd75e', '#7dffc9', '#ffffff'], unit);
            setHint('Play your week');
            onDone();
          }
          stamp(front, sun, sx(x), sy(y), 120 * unit, undefined, 0.6);
          stamp(front, gold, sx(x), sy(y - (k >= 1 ? Math.max(0, swing(now - struck[PLAN], 6, 15)) * 16 : 0)), CHIP * unit * (1 + 0.5 * Math.sin(k * Math.PI) + 0.25 * wobble(age, 6, 17) * Number(k >= 1)));
          shockwave(front, sx(to.x), sy(to.y), 130 * unit, age, 0.6, '#fff0b0');
        }

        if (orbSize > 0.01) {
          if (pulse < 0 && now > SORT - 0.12) {
            pulse = now;
            playRecording(true);
            hapticImpact();
          }
          const radius = 58 * unit * orbSize * beat;
          const cx = sx(orb.x);
          const cy = sy(orb.y);
          stamp(back, glows[0], cx, cy, radius * 5.4, undefined, 0.75);
          back.save();
          back.beginPath();
          back.arc(cx, cy, radius, 0, TAU);
          back.clip();
          back.fillStyle = '#251a78';
          back.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
          back.globalCompositeOperation = 'lighter';
          glows.forEach((art, i) => {
            const angle = clock * (0.9 + i * 0.27) + i * 1.7;
            stamp(back, art, cx + Math.cos(angle) * radius * 0.5, cy + Math.sin(angle * 1.2) * radius * 0.5, radius * 2.1, undefined, 0.9);
          });
          back.restore();
          back.globalAlpha = 0.9;
          back.lineWidth = 3 * unit;
          back.strokeStyle = '#fff';
          back.beginPath();
          back.arc(cx, cy, radius, 0, TAU);
          back.stroke();
          back.fillStyle = '#fff';
          drawStar(back, cx - radius * 0.08, cy + radius * 0.05, radius * 0.62);
          drawStar(back, cx + radius * 0.44, cy - radius * 0.42, radius * 0.27);
          back.globalAlpha = 1;
          shockwave(front, cx, cy, 230 * unit, now - pulse, 0.6, '#cfe4ff');
        }

        if (card.current) {
          const t = now - CARD;
          card.current.style.visibility = t > 0 ? 'visible' : 'hidden';
          if (t > 0) {
            const show = still ? 1 : spring(t, 6.5, 12);
            place(card.current, sx(0), sy(ORB.y - 26), 1.2 * Math.sin(clock * 1.4) + 5 * wobble(t, 5, 11), unit * lerp(0.3, 1, show));
            const next = Math.floor(clamp((t - 0.2) / TYPE) * TIP.length);
            if (next > letters) {
              if (Math.floor(next / 4) > Math.floor(letters / 4)) playNotch();
              letters = next;
              setTyped(next);
            }
          }
        }
        sparks.step(front, dt);
      },
    };
  };

  return (
    <World slot={slot} mood="coach" hint={hint} make={make} label="The AI coach sorts a sample week, finds that Saturday is the best day and plans a goal on Tuesday">
      <div ref={card} className={styles.card}>
        <span className={styles.caption}><Sparkles size={19} fill="#ffc53d" color="#6153c9" aria-hidden />Sample week</span>
        <p>{TIP.slice(0, typed)}<i>{TIP.slice(typed)}</i></p>
      </div>
    </World>
  );
}
