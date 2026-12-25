'use client';

import { useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { drawRays, drawStar, PackParticles } from '@/components/ui/packs/packFx';
import { playEquip, playMiss, playNotch, playPackSnap, playPop, playStreak, playSuccess } from '@/lib/catchSounds';
import { hapticCelebrate, hapticHeavy, hapticImpact, hapticTick } from '@/lib/haptics';
import { World, type Stage, type Touch, type WorldProps } from './World';
import { clamp, easeOut, follow, glowOf, lerp, place, RAD, shockwave, smooth, spring, stamp, swing, TAU, wobble } from './motion';
import { drawNumber, shatter, type Shard } from './shatter';
import styles from './StreakWorld.module.css';

type State = 'idle' | 'on' | 'missed' | 'saved';

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const START = 25;
const GAP = 53;
const WEEK_Y = 66;
const NUMBER_Y = -96;
const PAD_Y = 156;
const FRIDAY = 4;
const FIRST = 0.45;
const BEAT = 0.34;
const CRACK = FIRST + BEAT * 4 + 0.62;
const BREAK = CRACK + 0.42;
const RESCUE = BREAK + 1.05;
const AUTO_AFTER = 3.1;
const REWIND = 0.72;

export function StreakWorld({ slot, onDone }: WorldProps) {
  const [days, setDays] = useState<State[]>(() => DAYS.map(() => 'idle'));
  const [hint, setHint] = useState<string | null>(null);
  const discs = useRef<Array<HTMLDivElement | null>>([]);
  const pad = useRef<HTMLDivElement>(null);

  const make = (still: boolean) => {
    const sparks = new PackParticles();
    const ember = glowOf('#ffb347');
    const frost = glowOf('#7fb6ff');
    const leaf = glowOf('#8dffcf');
    const numbers = new Map<string, ReturnType<typeof drawNumber>>();
    const font = getComputedStyle(document.body).fontFamily;
    const number = (value: number) => {
      const key = String(value);
      if (!numbers.has(key)) numbers.set(key, drawNumber(key, font));
      return numbers.get(key)!;
    };
    let shards: Shard[] = [];
    const states: State[] = DAYS.map(() => 'idle');
    const hits = DAYS.map(() => -9);
    const embers = Array.from({ length: 34 }, (_, i) => ({ x: Math.random(), y: Math.random(), pace: 0.08 + Math.random() * 0.16, size: 5 + Math.random() * 13, phase: i }));
    let value = START;
    let bump = -9;
    let broke = 0;
    let loose = 0;
    let saved = 0;
    let whole = 0;
    let cold = 0;
    let shake = 0;
    let finished = 0;
    let held = false;
    let flown = 0;
    let quiet = 0;
    let asked = false;
    let padAt = { x: 0, y: 330 };
    let from = { x: 0, y: 0 };
    let grip = { x: 0, y: 0 };
    let last: Stage | null = null;

    const set = (index: number, state: State, clock: number) => {
      if (states[index] === state) return false;
      states[index] = state;
      hits[index] = clock;
      setDays([...states]);
      return true;
    };
    if (still) {
      DAYS.forEach((_, index) => { states[index] = index === FRIDAY ? 'saved' : 'on'; });
      setDays([...states]);
      value = START + 6;
      saved = whole = finished = broke = -9;
      onDone();
    }
    const spotOf = (index: number) => ({ x: (index - 3) * GAP, y: WEEK_Y });
    const local = (at: Touch) => ({ x: (at.x - last!.x) / last!.unit, y: (at.y - last!.y) / last!.unit });
    let time = 0;
    const ready = () => broke > 0 && time > RESCUE - 0.35 && !flown && !saved;
    const send = () => {
      if (!ready()) return;
      flown = time;
      from = { ...padAt };
      held = false;
      setHint(null);
      playEquip();
    };
    return {
      down(at: Touch) {
        const point = local(at);
        if (ready() && Math.hypot(point.x - padAt.x, point.y - padAt.y) < 96) {
          held = true;
          quiet = 0;
          grip = { x: padAt.x - point.x, y: padAt.y - point.y };
          hapticTick();
        } else if (finished) {
          sparks.confetti(at.x, at.y, ['#ffd75e', '#ff9d3c', '#ffffff'], last!.unit * 0.55);
          bump = time;
          playPop(3);
          hapticTick();
        }
      },
      move(at: Touch) {
        if (!held) return;
        const point = local(at);
        padAt = { x: point.x + grip.x, y: point.y + grip.y };
        quiet = 0;
        const goal = spotOf(FRIDAY);
        if (Math.hypot(padAt.x - goal.x, padAt.y - goal.y) < 46) send();
      },
      up(_: Touch, tapped: boolean) {
        if (!held) return;
        held = false;
        const goal = spotOf(FRIDAY);
        if (tapped || Math.hypot(padAt.x - goal.x, padAt.y - goal.y) < 110) send();
      },
      frame(dt: number, clock: number, stage: Stage) {
        last = stage;
        time = clock;
        const { unit, back, front } = stage;
        const sx = (x: number) => stage.x + x * unit;
        const sy = (y: number) => stage.y + y * unit;

        if (!broke) {
          for (let i = 0; i < FRIDAY; i += 1) {
            if (clock > FIRST + i * BEAT && set(i, 'on', clock)) {
              value += 1;
              bump = clock;
              playPop(i + 1);
              hapticImpact();
              const at = spotOf(i);
              sparks.confetti(sx(at.x), sy(at.y + 12), ['#ffd75e', '#ff9d3c'], unit * 0.34);
            }
          }
          if (clock > CRACK && set(FRIDAY, 'missed', clock)) {
            shards = shatter(number(value));
            playMiss();
            hapticHeavy();
            shake = 0.45;
          }
          if (clock > BREAK) {
            broke = clock;
            shake = 1;
            playPackSnap();
            hapticHeavy();
          }
        }
        const cracking = shards.length && !broke ? clamp((clock - CRACK) / 0.3) : 0;
        if (broke > 0 && !saved) {
          const t = clock - broke;
          loose = 0.3 * easeOut(t / 0.5) + 0.022 * Math.max(0, t - 0.2);
          if (t > 1.05 && !asked && !flown) { asked = true; setHint('Drop it on Friday'); }
          if (t > 0.7) quiet += held ? 0 : dt;
          if (quiet > AUTO_AFTER) send();
        }
        if (flown && !saved && clock > flown + 0.3) {
          saved = clock;
          set(FRIDAY, 'saved', clock);
          shake = 0.35;
          playStreak();
          hapticHeavy();
          whole = clock + REWIND;
          const at = spotOf(FRIDAY);
          sparks.confetti(sx(at.x), sy(at.y), ['#8dffcf', '#ffffff', '#ffb3d6'], unit * 0.7);
        }
        const rewind = saved > 0 ? clamp((clock - saved) / REWIND) : 0;
        const apart = loose * (1 - rewind * rewind * (3 - 2 * rewind));
        if (whole > 0 && clock >= whole && clock - dt < whole) {
          bump = clock;
          shake = 0.5;
          playNotch();
          hapticHeavy();
        }
        if (whole > 0) {
          for (const [step, index] of [[0.42, 5], [0.74, 6]] as const) {
            if (clock > whole + step && set(index, 'on', clock)) {
              value += 1;
              bump = clock;
              playPop(index + 1);
              hapticImpact();
            }
          }
          if (!finished && clock > whole + 1.02) {
            finished = clock;
            playSuccess();
            hapticCelebrate();
            sparks.confetti(sx(0), sy(NUMBER_Y), ['#ffd75e', '#ff9d3c', '#ffffff', '#8dffcf'], unit * 1.15);
            onDone();
          }
        }

        const chill = broke > 0 && !(rewind > 0.35) ? 1 : 0;
        cold += (chill - cold) * follow(chill ? 9 : 5, dt);
        stage.light(still ? 0 : cold);
        shake = Math.max(0, shake - dt * 1.7);
        const jx = Math.sin(clock * 88) * 11 * shake * shake * unit;
        const jy = Math.cos(clock * 74) * 8 * shake * shake * unit;

        const sun = finished ? clamp((clock - finished) / 0.4) : still ? 1 : 0;
        const streaking = finished || still ? 1 : states.filter((state) => state === 'on').length / 7;
        drawRays(back, { x: sx(0), y: sy(NUMBER_Y), reach: Math.hypot(stage.width, stage.height), turn: clock * 8 * RAD, color: '#ffc46b', power: (0.16 + 0.2 * streaking + 0.2 * sun) * (1 - cold) });
        stamp(back, cold > 0.5 ? frost : ember, sx(0), sy(NUMBER_Y), (430 + 26 * Math.sin(clock * 4)) * unit, undefined, cold > 0.5 ? 0.3 * cold : (0.4 + 0.3 * streaking) * (1 - cold));
        for (const spark of embers) {
          spark.y -= spark.pace * dt * (cold > 0.5 ? -2.6 : 1 + streaking * 1.4);
          if (spark.y < -0.05) spark.y = 1.05;
          if (spark.y > 1.06) spark.y = -0.04;
          const x = (spark.x + 0.02 * Math.sin(clock * 2 + spark.phase)) * stage.width;
          if (cold > 0.5) {
            back.globalAlpha = 0.34 * cold;
            back.strokeStyle = '#bcd8ff';
            back.lineWidth = 1.6 * unit;
            back.beginPath();
            back.moveTo(x, spark.y * stage.height);
            back.lineTo(x - 3 * unit, spark.y * stage.height + spark.size * 1.8 * unit);
            back.stroke();
            back.globalAlpha = 1;
          } else stamp(back, ember, x, spark.y * stage.height, spark.size * unit * (1 + 0.3 * Math.sin(clock * 6 + spark.phase)), undefined, 0.85 * Math.sin(clamp(spark.y) * Math.PI) * (1 - cold));
        }

        const cx = sx(0) + jx;
        const cy = sy(NUMBER_Y) + jy;
        if (!shards.length || (whole !== 0 && (clock >= whole || still))) {
          const art = number(value);
          const pop = 1 + 0.24 * swing(clock - bump, 6.5, 17);
          const squash = 1 - 0.1 * swing(clock - bump, 6.5, 17);
          const grow = unit * (0.86 + 0.14 * streaking) * (still ? 1 : spring(clock, 6, 11));
          back.drawImage(art.canvas, cx - (art.width * grow * pop) / 2, cy - (art.height * grow * squash * pop) / 2, art.width * grow * pop, art.height * grow * squash * pop);
        } else {
          const art = number(0);
          const ghost = clamp(apart * 5) * (1 - rewind);
          const rise = lerp(0.7, 0.95, spring(clock - broke, 5, 9)) * unit;
          back.globalAlpha = 0.24 * ghost;
          back.globalCompositeOperation = 'luminosity';
          back.drawImage(art.canvas, cx - (art.width * rise) / 2, cy - (art.height * rise) / 2, art.width * rise, art.height * rise);
          back.globalCompositeOperation = 'source-over';
          back.globalAlpha = 1;
          const grow = unit * (0.86 + 0.14 * (4 / 7));
          for (const shard of shards) {
            const t = apart;
            const jitter = cracking ? 2.4 * cracking : 0;
            const x = cx + (shard.x + shard.vx * t + Math.sign(shard.x) * jitter) * grow;
            const y = cy + (shard.y + shard.vy * t + 900 * t * t + (cracking ? Math.sin(shard.x) * jitter : 0)) * grow;
            const turn = shard.spin * t;
            front.save();
            front.globalAlpha = t > 0.02 ? clamp((y - stage.top) / (34 * unit) + 0.2, 0.12) : 1;
            front.translate(x, y);
            front.rotate(turn);
            front.scale(grow * Math.max(0.2, Math.abs(Math.cos(turn * 0.8))), grow);
            front.drawImage(shard.art, -shard.w / 2 - 0.3, -shard.h / 2 - 0.3, shard.w + 0.6, shard.h + 0.6);
            if (t > 0.02) {
              front.globalAlpha *= 0.5 * Math.max(0, Math.sin(clock * 2 + shard.x)) * clamp(t * 6);
              front.fillStyle = '#e8f4ff';
              drawStar(front, 0, 0, 13);
              front.globalAlpha = 1;
            }
            front.restore();
          }
          if (rewind > 0) stamp(front, leaf, cx, cy, 460 * unit * (1 - rewind * 0.6), undefined, 0.55 * Math.sin(rewind * Math.PI));
        }
        if (whole > 0 || saved > 0) {
          shockwave(front, sx(0), sy(NUMBER_Y), 260 * unit, clock - whole, 0.6, '#fff0b0');
          const at = spotOf(FRIDAY);
          shockwave(front, sx(at.x), sy(at.y + 12), 150 * unit, clock - saved, 0.55, '#bfffe2');
          shockwave(front, sx(at.x), sy(at.y + 12), 300 * unit, clock - saved - 0.12, 0.8, '#8dffcf');
        }

        DAYS.forEach((_, index) => {
          const at = spotOf(index);
          const age = clock - hits[index];
          const jolt = 0.3 * swing(age, 6, 17);
          const missed = states[index] === 'missed';
          const near = missed && held ? clamp(1 - Math.hypot(padAt.x - at.x, padAt.y - at.y) / 190) : 0;
          const beat = missed && broke > 0 ? 0.07 * Math.max(0, Math.sin(clock * 5)) + 0.25 * near : 0;
          place(discs.current[index], sx(at.x) + jx * 0.6 + (missed ? 6 * Math.sin(age * 46) * Math.max(0, 1 - age / 0.4) * unit : 0), sy(at.y) + jy * 0.6, 0, unit * (1 + jolt + beat), unit * (1 - jolt * 0.6 + beat));
          if (missed && broke > 0) {
            const loop = (clock * 0.9) % 1;
            shockwave(back, sx(at.x), sy(at.y + 12), 46 * unit, loop, 1, '#ffd0d0');
          }
        });

        if (pad.current) {
          const showing = broke > 0 && clock > RESCUE - 0.5 && !(saved > 0);
          pad.current.style.visibility = showing ? 'visible' : 'hidden';
          if (showing) {
            const goal = spotOf(FRIDAY);
            let size = 1;
            let turn = 4 * Math.sin(clock * 2.1);
            if (flown) {
              const k = clamp((clock - flown) / 0.3);
              const run = smooth(k);
              padAt = { x: lerp(from.x, goal.x, run), y: lerp(from.y, goal.y + 12, run) - 70 * Math.sin(k * Math.PI) * (from.y > goal.y + 30 ? 1 : 0.3) };
              size = lerp(1.1, 0.44, run) * (1 + 0.3 * Math.sin(k * Math.PI));
              turn = 360 * run;
            } else if (!held) {
              const rest = { x: 0, y: PAD_Y + 6 * Math.sin(clock * 2.6) };
              const rate = follow(9, dt);
              padAt = { x: lerp(padAt.x, rest.x, rate), y: lerp(padAt.y, rest.y, rate) };
              size = 1 + 0.05 * Math.sin(clock * 5.2) + 0.2 * wobble(clock - RESCUE + 0.3, 5, 12);
            } else size = 1.14;
            stamp(front, leaf, sx(padAt.x), sy(padAt.y), 250 * unit * size, undefined, 0.75);
            if (Math.random() < dt * 34) sparks.sparks(sx(padAt.x + (Math.random() - 0.5) * 90), sy(padAt.y + (Math.random() - 0.5) * 50), unit);
            place(pad.current, sx(padAt.x), sy(padAt.y), turn, unit * size);
            if (!held && !flown && clock > RESCUE + 0.1) {
              for (let i = 0; i < 4; i += 1) {
                const k = (clock * 0.8 + i / 4) % 1;
                front.globalAlpha = Math.sin(k * Math.PI) * 0.75;
                front.fillStyle = '#d8ffef';
                const x = lerp(0, goal.x, k) + 26 * Math.sin(k * Math.PI);
                front.beginPath();
                front.arc(sx(x), sy(lerp(PAD_Y - 52, goal.y + 44, k)), 3.4 * unit, 0, TAU);
                front.fill();
              }
              front.globalAlpha = 1;
            }
          }
        }
        sparks.step(front, dt);
      },
    };
  };

  return (
    <World slot={slot} mood="streak" hint={hint} make={make} label="A missed Friday breaks a 29 day streak, and one Lily Pad puts it back together">
      {DAYS.map((day, index) => (
        <div key={index} ref={(node) => { discs.current[index] = node; }} className={styles.day} data-state={days[index]}>
          {day}
          <span className={styles.disc}>
            {days[index] === 'saved' ? <Icon name="dayOff" size={42} /> : days[index] === 'missed' ? <X size={26} strokeWidth={4} aria-hidden /> : <Check size={26} strokeWidth={4.4} aria-hidden />}
          </span>
        </div>
      ))}
      <div ref={pad} className={styles.pad}><Icon name="dayOff" size={112} /></div>
    </World>
  );
}
