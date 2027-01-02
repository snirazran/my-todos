'use client';

import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { drawRays, drawTwinkles, PackParticles } from '@/components/ui/packs/packFx';
import { playGolden, playPackLand, playPackSnap, playPop, playSuccess } from '@/lib/catchSounds';
import { hapticCelebrate, hapticHeavy, hapticImpact, hapticTick } from '@/lib/haptics';
import { STOPS, type Stop } from '@/lib/plus/journey';
import { BuddyIcon } from '../PrizeArt';
import { World, type Stage, type WorldProps } from './World';
import { clamp, easeOut, glowOf, lerp, place, RAD, shockwave, smooth, spring, stamp, swing } from './motion';
import styles from './BonusWorld.module.css';

const GAP = 9;
const SIDE = 14;
const LAND = 0.34;
const BURST = 1.12;
const EACH = 0.06;
const FLIGHT = 0.42;
const PICK = 0.3;
const SHAPES = [3, 4, 6];

function arrange(count: number, width: number, height: number) {
  const plans = SHAPES.map((columns) => {
    const rows = Math.ceil(count / columns);
    const w = Math.min(142, (width - SIDE * 2 - GAP * (columns - 1)) / columns);
    const h = Math.min(126, (height - GAP * (rows - 1)) / rows);
    return { columns, rows, w, h, unit: Math.min(w / 112, h / 100) };
  });
  const best = plans.reduce((a, b) => (b.unit > a.unit * 1.02 ? b : a));
  const cells = Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / best.columns);
    const across = Math.min(best.columns, count - row * best.columns);
    return { x: (index % best.columns - (across - 1) / 2) * (best.w + GAP), y: (row - (best.rows - 1) / 2) * (best.h + GAP) };
  });
  return { ...best, cells };
}

export function BonusWorld({ slot, onDone, bonuses, seen, quick, onPick }: WorldProps & {
  bonuses: Stop[];
  seen: Stop[];
  quick: boolean;
  onPick: (stop: Stop) => void;
}) {
  const emblem = useRef<HTMLDivElement>(null);
  const tiles = useRef<Array<HTMLButtonElement | null>>([]);
  const tapped = useRef<(index: number) => void>(() => {});
  const picker = useRef(onPick);
  useEffect(() => { picker.current = onPick; });

  const make = (still: boolean) => {
    const sparks = new PackParticles();
    const gold = glowOf('#ffd75e');
    const white = glowOf('#ffffff');
    const start = quick ? 0 : BURST;
    const landed: number[] = bonuses.map(() => (still ? -9 : 0));
    const struck: number[] = bonuses.map(() => -9);
    let grid = arrange(bonuses.length, 360, 420);
    let slammed = still || quick ? -9 : 0;
    let burst = still || quick ? -9 : 0;
    let done = still;
    let shake = 0;
    let picked: { index: number; at: number; sent: boolean } | null = null;
    let last: Stage | null = null;
    let time = 0;
    if (still) onDone();

    tapped.current = (index) => {
      if (picked) return;
      if (still || !last) {
        picker.current(bonuses[index]);
        return;
      }
      picked = { index, at: time, sent: false };
      playPop(5);
      hapticImpact();
      const cell = grid.cells[index];
      sparks.confetti(last.x + cell.x, last.y + cell.y, ['#ffd75e', '#ffffff'], last.unit);
    };
    return {
      resize(stage: Stage) {
        grid = arrange(bonuses.length, stage.width, stage.room);
        for (const node of tiles.current) {
          if (!node) continue;
          node.style.width = `${grid.w.toFixed(1)}px`;
          node.style.height = `${grid.h.toFixed(1)}px`;
          node.style.setProperty('--u', clamp(grid.unit, 0.62, 1.2).toFixed(3));
        }
      },
      frame(dt: number, clock: number, stage: Stage) {
        last = stage;
        time = clock;
        const { unit, back, front, x: cx, y: cy } = stage;
        const reach = Math.hypot(stage.width, stage.height);
        shake = Math.max(0, shake - dt * 4);
        const jolt = shake * 7 * Math.sin(clock * 90) * unit;

        const drop = clamp((clock - 0.08) / (LAND - 0.08));
        if (!slammed && drop >= 1) {
          slammed = clock;
          shake = 1;
          playPackLand();
          hapticHeavy();
        }
        const charge = slammed > 0 && !burst ? clamp((clock - slammed) / (BURST - LAND)) : 0;
        if (slammed > 0 && !burst && clock >= BURST) {
          burst = clock;
          shake = 1;
          playPackSnap();
          playGolden();
          hapticCelebrate();
          sparks.confetti(cx, cy, ['#ffd75e', '#ff9d3c', '#ffffff'], unit * 1.7);
        }
        const power = burst ? 1 : slammed ? 0.35 + 0.5 * charge : 0.3;
        drawRays(back, { x: cx, y: cy, reach: reach * 1.1, turn: clock * (11 + 40 * charge) * RAD, color: '#ffe08a', power: 0.55 * power });
        stamp(back, gold, cx, cy, (420 + 30 * Math.sin(clock * 3) + 260 * charge) * unit, undefined, 0.85 * power);
        if (charge) stamp(back, white, cx, cy, 380 * charge * unit, undefined, 0.7 * charge);

        if (emblem.current) {
          const gone = burst ? clamp((clock - burst) / 0.16) : 0;
          const hit = swing(clock - slammed, 6, 17) * (slammed > 0 ? 1 : 0);
          const size = unit * (1 + 2.6 * (1 - easeOut(drop))) * (1 + 0.24 * charge * charge + 0.9 * gone);
          const tremble = charge * charge * 7;
          place(emblem.current, cx + Math.sin(clock * 83) * tremble * unit, cy + jolt + Math.cos(clock * 71) * tremble * unit * 0.6,
            Math.sin(clock * 61) * tremble, size * (1 + 0.2 * hit), size * (1 - 0.18 * hit));
          emblem.current.style.opacity = quick || still ? '0' : (clamp((clock - 0.06) / 0.08) * (1 - gone)).toFixed(3);
        }

        const pick = picked ? clamp((clock - picked.at) / PICK) : 0;
        bonuses.forEach((_, index) => {
          const node = tiles.current[index];
          if (!node) return;
          const cell = grid.cells[index];
          const since = still ? 9 : clock - start - index * (quick ? 0.022 : EACH);
          node.style.visibility = since > 0 ? 'visible' : 'hidden';
          if (since <= 0) return;
          const go = quick ? spring(since, 8, 12) : easeOut(since / FLIGHT);
          if (!landed[index] && since >= (quick ? 0.16 : FLIGHT * 0.72)) {
            landed[index] = clock;
            if (!quick) {
              struck[index] = clock;
              playPop(Math.round((index / bonuses.length) * 9));
              hapticTick();
              sparks.confetti(cx + cell.x, cy + cell.y, ['#ffd75e', '#ffffff'], unit * 0.34);
            }
          }
          const side = cell.x < 0 ? -1 : 1;
          const arc = quick ? 0 : Math.sin(Math.PI * clamp(since / FLIGHT));
          const x = quick ? cell.x : lerp(0, cell.x, go) + side * arc * 26 * unit;
          const y = quick ? cell.y + (1 - go) * 90 : lerp(0, cell.y, go) - arc * 58 * unit;
          const jump = swing(clock - struck[index], 6.5, 17);
          const wave = done && !picked ? Math.max(0, Math.sin(clock * 1.9 - (index % grid.columns) * 0.5 - Math.floor(index / grid.columns) * 0.75)) ** 14 : 0;
          const own = picked?.index === index;
          const grow = (quick ? 0.7 + 0.3 * go : lerp(0.16, 1, go)) * (1 + 0.42 * arc) * (own ? 1 + 0.55 * easeOut(pick) : 1 - 0.22 * smooth(pick));
          const roll = quick || still ? 0 : side * 220 * (1 - go);
          place(node, cx + x, cy + y + jolt - (Math.max(0, jump) * 9 + wave * 5) * unit, roll + 4 * jump * side + wave * 2.4 * Math.sin(clock * 22) * side,
            grow * (1 + 0.13 * jump + 0.035 * wave), grow * (1 - 0.12 * jump + 0.035 * wave));
          node.style.zIndex = own ? '5' : landed[index] ? '3' : '4';
          node.style.opacity = (own ? 1 : 1 - pick).toFixed(3);
        });
        if (!done && landed.every(Boolean) && clock - Math.max(...landed) > (quick ? 0.05 : 0.3)) {
          done = true;
          if (!quick) {
            playSuccess();
            hapticHeavy();
            grid.cells.forEach((cell, index) => { struck[index] = clock + Math.hypot(cell.x, cell.y) / 1500; });
          }
          onDone();
        }
        if (slammed > 0) shockwave(back, cx, cy, 330 * unit, clock - slammed, 0.6, '#fff0b0');
        if (burst > 0) {
          shockwave(front, cx, cy, 520 * unit, clock - burst, 0.7, '#fff6d6');
          const flash = 1 - (clock - burst) / 0.2;
          if (flash > 0) stamp(front, white, cx, cy, reach * 1.6, undefined, flash);
        }
        if (done) drawTwinkles(front, { box: { x: SIDE, y: cy - stage.room / 2, width: stage.width - SIDE * 2, height: stage.room }, unit, time: clock, power: 0.8 * (1 - pick) });
        sparks.step(front, dt);
        if (picked) {
          const cell = grid.cells[picked.index];
          const open = smooth(clamp((pick - 0.25) / 0.75));
          front.fillStyle = '#ffe9ae';
          front.globalAlpha = 1;
          front.beginPath();
          front.arc(cx + cell.x, cy + cell.y, open * reach, 0, Math.PI * 2);
          front.fill();
          if (pick >= 1 && !picked.sent) {
            picked.sent = true;
            picker.current(bonuses[picked.index]);
          }
        }
      },
    };
  };

  return (
    <World slot={slot} mood="all" make={make} role="group" label={`${bonuses.length} more bonuses that come with Plus`}>
      <div ref={emblem} className={styles.emblem}><Icon name="frogPlus" size="100%" /></div>
      {bonuses.map((stop, index) => {
        const { icon, big, small } = STOPS[stop];
        return (
          <button key={stop} type="button" data-free ref={(node) => { tiles.current[index] = node; }} className={styles.tile} onClick={() => tapped.current(index)}>
            <span className={styles.art} aria-hidden>{icon === 'buddy' ? <BuddyIcon size={46} /> : <Icon name={icon} size="100%" />}</span>
            <b>{big}</b>
            <small>{small}</small>
            {seen.includes(stop) && <span className={styles.seen}><Check size={13} strokeWidth={4.5} aria-hidden /><span className="sr-only">Seen</span></span>}
          </button>
        );
      })}
    </World>
  );
}
