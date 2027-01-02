'use client';

import { useRef, useState, type CSSProperties } from 'react';
import { Heart, Lock } from 'lucide-react';
import { itemArtSmall } from '@/components/ui/skins/ItemArt';
import { drawRays, drawTwinkles, PackParticles } from '@/components/ui/packs/packFx';
import { playGolden, playPop, playSuccess } from '@/lib/catchSounds';
import { hapticCelebrate, hapticTick } from '@/lib/haptics';
import { PLUS_PERKS } from '@/lib/plusPaywall';
import { specials, tagColors, wishes } from './samples';
import { World, type Stage, type Touch, type WorldProps } from './World';
import { clamp, easeOut, follow, glowOf, place, RAD, shockwave, smooth, spring, stamp, swing } from './motion';
import worldStyles from './World.module.css';
import styles from './WallWorld.module.css';

const WALLS = {
  special: { perk: PLUS_PERKS.special, columns: 4, size: 84, gap: 92, label: 'Six Specials open every day, and Plus opens twelve' },
  wishlist: { perk: PLUS_PERKS.wishlist, columns: 4, size: 86, gap: 94, label: 'The wishlist grows from four slots to ten' },
  tags: { perk: PLUS_PERKS.tags, columns: 10, size: 33, gap: 37, label: 'The tag limit grows from ten to fifty' },
};
const COUNT_Y = -136;
const GRID_Y = 54;
const DEAL = 0.75;
const AUTO_AFTER = 2.6;
const WAVE = 1.15;

export function WallWorld({ slot, onDone, kind }: WorldProps & { kind: keyof typeof WALLS }) {
  const { perk, columns, size, gap, label } = WALLS[kind];
  const free = Number(perk.free);
  const total = Number(perk.plus);
  const pieces = kind === 'special' ? specials : wishes;
  const [count, setCount] = useState(free);
  const [hint, setHint] = useState<string | null>(null);
  const tiles = useRef<Array<HTMLDivElement | null>>([]);
  const number = useRef<HTMLDivElement>(null);
  const rows = Math.ceil(total / columns);

  const make = (still: boolean) => {
    const sparks = new PackParticles();
    const gold = glowOf('#ffd75e');
    const cells = Array.from({ length: total }, (_, index) => {
      const row = Math.floor(index / columns);
      const across = Math.min(columns, total - row * columns);
      return { x: (index % columns - (across - 1) / 2) * gap, y: GRID_Y + (row - (rows - 1) / 2) * gap };
    });
    const opened: number[] = cells.map((_, index) => (index < free || still ? -9 : 0));
    const struck: number[] = cells.map(() => -9);
    let auto = 0;
    let open = still ? total : free;
    let bump = -9;
    let finished = still ? -9 : 0;
    let heat = still ? 1 : 0;
    let asked = false;
    let before: Touch | null = null;
    let last: Stage | null = null;
    let time = 0;
    if (still) {
      setCount(total);
      onDone();
    }
    const reveal = (index: number) => {
      if (opened[index] || !last) return;
      opened[index] = time;
      struck[index] = time;
      open += 1;
      bump = time;
      setCount(open);
      playPop(Math.round(((open - free) / (total - free)) * 9));
      hapticTick();
      sparks.confetti(last.x + cells[index].x * last.unit, last.y + cells[index].y * last.unit, ['#ffd75e', '#ffffff'], last.unit * (size > 50 ? 0.42 : 0.16));
      if (open === total) finished = time + 0.42;
    };
    const touch = (point: Touch) => {
      if (!last || time < DEAL) return;
      const at = { x: (point.x - last.x) / last.unit, y: (point.y - last.y) / last.unit };
      const from = before ?? at;
      const steps = Math.max(1, Math.ceil(Math.hypot(at.x - from.x, at.y - from.y) / (gap * 0.4)));
      for (let step = 1; step <= steps; step += 1) {
        const x = from.x + ((at.x - from.x) * step) / steps;
        const y = from.y + ((at.y - from.y) * step) / steps;
        cells.forEach((cell, index) => {
          const reach = Math.max(size * 0.55, 34);
          if (Math.hypot(cell.x - x, cell.y - y) > reach) return;
          if (!opened[index]) {
            setHint(null);
            auto = Math.max(auto, 0);
            reveal(index);
          } else if (time - struck[index] > 0.35) {
            struck[index] = time;
            playPop(index % 9);
            hapticTick();
          }
        });
      }
      before = at;
    };
    return {
      down(point: Touch) { before = null; touch(point); },
      move(point: Touch) { touch(point); },
      up() { before = null; },
      frame(dt: number, clock: number, stage: Stage) {
        last = stage;
        time = clock;
        const { unit, back, front } = stage;
        const sx = (x: number) => stage.x + x * unit;
        const sy = (y: number) => stage.y + y * unit;
        if (!asked && clock > DEAL + 0.3 && !still) {
          asked = true;
          setHint('Swipe to unlock!');
        }
        if (!finished && clock > AUTO_AFTER + auto && !before) {
          setHint(null);
          const share = clamp((clock - AUTO_AFTER) / WAVE);
          const due = free + Math.ceil(share * (total - free));
          for (let index = free; index < due; index += 1) reveal(index);
        }
        if (finished > 0 && clock >= finished && clock - dt < finished) {
          bump = clock;
          playGolden();
          playSuccess();
          hapticCelebrate();
          sparks.confetti(sx(0), sy(COUNT_Y), ['#ffd75e', '#ff9d3c', '#ffffff'], unit * 1.2);
          cells.forEach((cell, index) => { struck[index] = clock + Math.hypot(cell.x, cell.y - COUNT_Y) / 900; });
          onDone();
        }
        const over = finished && clock > finished ? 1 : 0;
        heat += (Math.max(over, clamp((open - free) / (total - free)) * 0.6) - heat) * follow(4, dt);
        stage.light(heat);
        drawRays(back, { x: sx(0), y: sy(COUNT_Y), reach: Math.hypot(stage.width, stage.height) * 1.1, turn: clock * 8 * RAD, color: heat > 0.4 ? '#ffe08a' : '#7be0bd', power: 0.18 + 0.36 * heat });
        stamp(back, gold, sx(0), sy(COUNT_Y), (320 + 20 * Math.sin(clock * 4)) * unit, undefined, 0.25 + 0.45 * heat);

        cells.forEach((cell, index) => {
          const node = tiles.current[index];
          if (!node) return;
          const wait = (index / total) * 0.35;
          const dealt = still ? 1 : spring(clock - 0.05 - wait, 6, 11);
          const flip = opened[index] < 0 ? 1 : opened[index] ? clamp((clock - opened[index]) / 0.32) : 0;
          const angle = smooth(flip) * 180;
          const face = angle > 90;
          const jolt = swing(clock - struck[index], 7, 19);
          const shiver = !opened[index] && asked ? Math.max(0, Math.sin(clock * 2.6 - index * 0.55)) ** 10 : 0;
          const wide = Math.max(0.05, Math.abs(Math.cos(angle * RAD)));
          const lift = Math.sin(flip * Math.PI) * (flip < 1 ? 1 : 0);
          place(node, sx(cell.x), sy(cell.y + (1 - dealt) * 380) - (lift * 20 + Math.max(0, jolt) * 14) * unit, shiver * 7 * Math.sin(clock * 40) + 3 * jolt,
            unit * wide * (1 + 0.22 * lift + 0.18 * jolt), unit * (1 + 0.22 * lift - 0.12 * jolt));
          node.style.zIndex = flip > 0 && flip < 1 ? '5' : '3';
          const [shut, front] = node.children as unknown as HTMLElement[];
          shut.style.visibility = face ? 'hidden' : 'visible';
          front.style.visibility = face ? 'visible' : 'hidden';
        });
        if (over) {
          shockwave(front, sx(0), sy(COUNT_Y), 420 * unit, clock - finished, 0.8, '#fff0b0');
          drawTwinkles(front, { box: { x: sx(-170), y: sy(GRID_Y - rows * gap * 0.5), width: 340 * unit, height: rows * gap * unit }, unit, time: clock, power: clamp((clock - finished - 0.3) / 0.4) });
        }
        sparks.step(front, dt);
        const hit = clock - bump;
        place(number.current, sx(0), sy(COUNT_Y), 0, unit * easeOut(clock / 0.3) * (1 + (over ? 0.42 : 0.2) * swing(hit, 6, 17)));
      },
    };
  };

  return (
    <World slot={slot} mood="wall" hint={hint} make={make} label={label}>
      <div ref={number} className={`${worldStyles.big} ${styles.count}`}><i data-text={count}>{count}</i></div>
      {Array.from({ length: total }, (_, index) => {
        const piece = pieces[index];
        return (
          <div key={index} ref={(node) => { tiles.current[index] = node; }} className={styles.tile} data-own={index < free || undefined} style={{ width: size, height: size }}>
            <span className={`${styles.side} ${styles.shut}`}>{kind === 'wishlist' ? <Heart size={size * 0.4} strokeWidth={3} aria-hidden /> : <Lock size={size * 0.4} strokeWidth={3} aria-hidden />}</span>
            {kind === 'tags' ? (
              <span className={`${styles.side} ${styles.tag}`} style={{ '--tag': tagColors[(index + Math.floor(index / 10) * 3) % tagColors.length] } as CSSProperties} />
            ) : (
              <span className={`${styles.side} ${styles.open}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {piece && <img src={itemArtSmall(piece)} alt="" draggable={false} />}
              </span>
            )}
          </div>
        );
      })}
    </World>
  );
}
