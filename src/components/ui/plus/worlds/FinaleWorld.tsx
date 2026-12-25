'use client';

import { useRef, type ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';
import { drawRays, drawTwinkles, PackParticles } from '@/components/ui/packs/packFx';
import { playGolden, playPackLand, playPop, playStreak, playSuccess } from '@/lib/catchSounds';
import { hapticCelebrate, hapticHeavy, hapticImpact, hapticTick } from '@/lib/haptics';
import { PLUS_PERKS } from '@/lib/plusPaywall';
import { BuddyIcon } from '../PrizeArt';
import { World, type Stage, type Touch, type WorldProps } from './World';
import { clamp, easeOut, glowOf, place, RAD, shockwave, stamp, swing } from './motion';
import styles from './FinaleWorld.module.css';

const perks: Array<{ art: ReactNode; big: string; small: string }> = [
  { art: <BuddyIcon size={56} />, big: 'Firefly', small: 'your own buddy' },
  { art: <Icon name="closetPacks" size={52} />, big: `${PLUS_PERKS.gifts.plus} prizes`, small: 'in every pack' },
  { art: <Icon name="quests" size={50} />, big: '2× flies', small: 'on daily quests' },
  { art: <Icon name="dayOff" size={50} />, big: '1 day off', small: 'every month' },
];
const EMBLEM_Y = -112;
const SPOTS = [{ x: -95, y: 34 }, { x: 95, y: 34 }, { x: -95, y: 150 }, { x: 95, y: 150 }];
const FIRST = 0.62;
const GAP = 0.34;
const SLAM = 0.17;

export function FinaleWorld({ slot, onDone }: WorldProps) {
  const emblem = useRef<HTMLDivElement>(null);
  const tiles = useRef<Array<HTMLDivElement | null>>([]);

  const make = (still: boolean) => {
    const sparks = new PackParticles();
    const gold = glowOf('#ffd75e');
    const white = glowOf('#ffffff');
    const landed: number[] = perks.map(() => (still ? -9 : 0));
    const struck: number[] = perks.map(() => -9);
    let slammed = still ? -9 : 0;
    let done = still;
    let shake = 0;
    let poked = -9;
    let last: Stage | null = null;
    let time = 0;
    if (still) onDone();
    return {
      down(at: Touch) {
        if (!last) return;
        const x = (at.x - last.x) / last.unit;
        const y = (at.y - last.y) / last.unit;
        const index = SPOTS.findIndex((spot) => Math.abs(spot.x - x) < 86 && Math.abs(spot.y - y) < 54);
        if (index >= 0 && landed[index]) {
          struck[index] = time;
          playPop(index * 2);
          hapticTick();
          sparks.confetti(at.x, at.y, ['#ffd75e', '#ffffff'], last.unit * 0.5);
        } else if (Math.hypot(x, y - EMBLEM_Y) < 110 && slammed) {
          poked = time;
          playStreak();
          hapticImpact();
          sparks.confetti(last.x, last.y + EMBLEM_Y * last.unit, ['#ffd75e', '#ff9d3c', '#ffffff'], last.unit);
        }
      },
      frame(dt: number, clock: number, stage: Stage) {
        last = stage;
        time = clock;
        const { unit, back, front } = stage;
        shake = Math.max(0, shake - dt * 5);
        const jolt = shake * 7 * Math.sin(clock * 90) * unit;
        const sx = (x: number) => stage.x + x * unit;
        const sy = (y: number) => stage.y + y * unit + jolt;
        const drop = clamp((clock - 0.1) / 0.24);
        if (!slammed && drop >= 1) {
          slammed = clock;
          shake = 1;
          playPackLand();
          hapticHeavy();
          sparks.confetti(sx(0), sy(EMBLEM_Y), ['#ffd75e', '#ff9d3c', '#ffffff'], unit * 1.2);
        }
        const power = slammed ? 1 : 0.3;
        drawRays(back, { x: sx(0), y: sy(EMBLEM_Y), reach: Math.hypot(stage.width, stage.height) * 1.15, turn: clock * 11 * RAD, color: '#ffe08a', power: 0.55 * power });
        stamp(back, gold, sx(0), sy(EMBLEM_Y), (500 + 30 * Math.sin(clock * 3)) * unit, undefined, 0.9 * power);
        stamp(back, white, sx(0), sy(EMBLEM_Y), 260 * unit, undefined, 0.5 * power);
        const bounce = swing(clock - Math.max(slammed, poked), 5.5, 16);
        const size = unit * (1 + 2.4 * (1 - easeOut(drop)));
        place(emblem.current, sx(0), sy(EMBLEM_Y) - (done ? 4 * Math.sin(clock * 2.2) * unit : 0), 3 * Math.sin(clock * 1.6) + 9 * bounce, size * (1 + 0.16 * bounce), size * (1 - 0.14 * bounce));
        if (emblem.current) emblem.current.style.opacity = String(clamp((clock - 0.08) / 0.08));

        perks.forEach((_, index) => {
          const node = tiles.current[index];
          if (!node) return;
          const at = FIRST + index * GAP;
          const k = still ? 1 : clamp((clock - at) / SLAM);
          node.style.visibility = k > 0 ? 'visible' : 'hidden';
          if (!k) return;
          if (k >= 1 && !landed[index]) {
            landed[index] = clock;
            struck[index] = clock;
            shake = 0.5;
            playPop(index * 2);
            hapticImpact();
            sparks.confetti(sx(SPOTS[index].x), sy(SPOTS[index].y), ['#ffd75e', '#ffffff'], unit * 0.7);
          }
          const hit = swing(clock - struck[index], 7, 19);
          const beat = done ? 0.035 * Math.max(0, Math.sin(clock * 2.6 - index * 0.7)) ** 6 : 0;
          const near = 1 + 1.5 * (1 - easeOut(k));
          const side = index % 2 ? 1 : -1;
          place(node, sx(SPOTS[index].x + side * 90 * (1 - k)), sy(SPOTS[index].y), side * (2 + 14 * (1 - k)) + 3 * hit, unit * near * (1 + 0.11 * hit + beat), unit * near * (1 - 0.12 * hit + beat));
          node.style.opacity = String(clamp(k * 2.4));
          shockwave(front, sx(SPOTS[index].x), sy(SPOTS[index].y), 130 * unit, clock - landed[index], 0.35, '#fff0b0');
        });
        if (!done && landed.every(Boolean) && clock - landed[perks.length - 1] > 0.35) {
          done = true;
          playGolden();
          playSuccess();
          hapticCelebrate();
          sparks.confetti(sx(-90), sy(20), ['#ffd75e', '#ffffff'], unit * 1.2);
          sparks.confetti(sx(90), sy(20), ['#ffd75e', '#ff9d3c'], unit * 1.2);
          perks.forEach((__, index) => { struck[index] = clock + index * 0.07; });
          onDone();
        }
        shockwave(front, sx(0), sy(EMBLEM_Y), 460 * unit, clock - slammed, 0.7, '#fff0b0');
        if (clock - slammed < 0.12 && slammed > 0) stamp(front, white, sx(0), sy(EMBLEM_Y), 900 * unit, undefined, 1 - (clock - slammed) / 0.12);
        if (done) drawTwinkles(front, { box: { x: sx(-180), y: sy(-200), width: 360 * unit, height: 390 * unit }, unit, time: clock, power: 1 });
        sparks.step(front, dt);
      },
    };
  };

  return (
    <World slot={slot} mood="all" make={make} label="Everything in Plus: a firefly buddy, two prizes in every pack, double quest flies and a day off every month">
      <div ref={emblem} className={styles.emblem}><Icon name="frogPlus" size="100%" /></div>
      {perks.map((perk, index) => (
        <div key={index} ref={(node) => { tiles.current[index] = node; }} className={styles.tile}>
          <span>{perk.art}</span>
          <div><b>{perk.big}</b><small>{perk.small}</small></div>
        </div>
      ))}
    </World>
  );
}
