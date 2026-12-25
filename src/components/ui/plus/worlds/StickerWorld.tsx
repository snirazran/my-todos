'use client';

import { useRef, useState } from 'react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { PondSticker } from '@/components/ui/friends/PondSticker';
import { drawRays, PackParticles } from '@/components/ui/packs/packFx';
import { playItemLand, playPop, playSuccess, playThwip } from '@/lib/catchSounds';
import type { Sticker } from '@/lib/friends/gifts';
import type { FrogEmote } from '@/lib/frogEmotes';
import { hapticCelebrate, hapticHeavy, hapticTick } from '@/lib/haptics';
import { LilyPadArt } from '../PondArt';
import { sampleLooks } from './samples';
import { World, type Stage, type Touch, type WorldProps } from './World';
import { clamp, easeOut, follow, glowOf, lerp, place, RAD, shockwave, smooth, spring, stamp, swing, TAU, wobble } from './motion';
import styles from './StickerWorld.module.css';

const SIZE = 210;
const SPOTS = [
  { x: -112, y: -104, turn: -14, size: 0.74 },
  { x: 116, y: -70, turn: 12, size: 0.72 },
  { x: -106, y: 128, turn: 9, size: 0.7 },
];
const SHOWN = 1.5;
const SLAP = 0.16;
const FIRST = 0.35;
const EACH = 1.95;
const MOST = 7;
const COLORS = [['#ffd75e', '#fff3b8'], ['#7fe9ff', '#ffffff'], ['#c79bff', '#ffd1ec']];
const REACTIONS: FrogEmote[] = ['surprised', 'loveShy', 'celebrate', 'love', 'tada'];

type Slap = { key: number; pick: number; x: number; y: number; turn: number; size: number; at: number; hero: boolean; hit: boolean };
type Blob = { x: number; y: number; vx: number; vy: number; size: number; age: number; life: number; color: string };

export function StickerWorld({ slot, onDone, stickers }: WorldProps & { stickers: Sticker[] }) {
  const [slaps, setSlaps] = useState<Slap[]>([]);
  const [hint, setHint] = useState<string | null>(null);
  const nodes = useRef(new Map<number, HTMLSpanElement>());
  const seat = useRef<HTMLDivElement>(null);
  const frog = useRef<FrogHandle>(null);
  const friend = sampleLooks[5];
  const shown = stickers.slice(0, SPOTS.length);

  const make = (still: boolean) => {
    const sparks = new PackParticles();
    const glow = glowOf('#ffe3f4');
    const blobs: Blob[] = [];
    let list: Slap[] = [];
    let count = 0;
    let heroes = 0;
    let taps = 0;
    let impact = -9;
    let ring = { x: 0, y: 0, size: 0, color: '#fff' };
    let done = still;
    let heat = 0;
    let last: Stage | null = null;
    let time = 0;

    const add = (slap: Omit<Slap, 'key' | 'hit'>) => {
      count += 1;
      list = [...list, { ...slap, key: count, hit: false }];
      const extra = list.filter((one) => !one.hero);
      if (extra.length > MOST) list = list.filter((one) => one !== extra[0]);
      setSlaps(list);
    };
    if (still) {
      list = shown.map((_, pick) => ({ key: pick + 1, pick, ...SPOTS[pick], at: -9, hero: true, hit: true }));
      heroes = shown.length;
      queueMicrotask(() => setSlaps(list));
      onDone();
    }
    const land = (slap: Slap, stage: Stage) => {
      slap.hit = true;
      impact = time;
      const colors = COLORS[slap.pick % COLORS.length];
      ring = { x: slap.x, y: slap.y, size: slap.size, color: colors[0] };
      for (let i = 0; i < 22; i += 1) {
        const angle = (i / 22) * TAU + Math.random() * 0.3;
        const push = 210 + Math.random() * 330;
        blobs.push({ x: slap.x + Math.cos(angle) * 40, y: slap.y + Math.sin(angle) * 40, vx: Math.cos(angle) * push, vy: Math.sin(angle) * push - 70, size: 5 + Math.random() * 11, age: 0, life: 0.45 + Math.random() * 0.35, color: colors[i % 2] });
      }
      sparks.confetti(stage.x + slap.x * stage.unit, stage.y + slap.y * stage.unit, colors, stage.unit * (slap.hero ? 0.9 : 0.5));
      playItemLand();
      hapticHeavy();
      frog.current?.fireEmote(REACTIONS[(slap.hero ? slap.pick : taps) % REACTIONS.length]);
    };
    return {
      down(point: Touch) {
        if (!last || !done) return;
        taps += 1;
        add({
          pick: taps % shown.length, x: (point.x - last.x) / last.unit, y: (point.y - last.y) / last.unit,
          turn: (Math.random() - 0.5) * 44, size: 0.5 + Math.random() * 0.14, at: time, hero: false,
        });
        playPop(taps % 8);
        hapticTick();
      },
      frame(dt: number, clock: number, stage: Stage) {
        last = stage;
        time = clock;
        const { unit, back, front } = stage;
        const sx = (x: number) => stage.x + x * unit;
        const sy = (y: number) => stage.y + y * unit;
        if (heroes < shown.length && clock > FIRST + heroes * EACH) {
          add({ pick: heroes, ...SPOTS[heroes], at: clock, hero: true });
          heroes += 1;
          playThwip({ duration: 0.3, reach: 0.6 });
        }
        if (!done && heroes === shown.length && clock > FIRST + (heroes - 1) * EACH + SHOWN + SLAP + 0.4) {
          done = true;
          playSuccess();
          hapticCelebrate();
          sparks.confetti(sx(0), sy(0), ['#ffd75e', '#ff8fb8', '#7fe9ff', '#ffffff'], unit * 1.2);
          setHint('Tap to stick!');
          onDone();
        }

        const live = list.find((slap) => slap.hero && !slap.hit);
        const showing = live ? clamp((clock - live.at) / 0.25) : 0;
        heat += ((live ? 1 : 0) - heat) * follow(7, dt);
        stage.light(heat);
        const since = clock - impact;
        const shake = Math.max(0, 1 - since / 0.28) ** 2 * 9 * unit;
        const jx = Math.sin(clock * 90) * shake;
        const jy = Math.cos(clock * 78) * shake;
        drawRays(back, {
          x: sx(0), y: sy(live ? -20 : 30), reach: Math.hypot(stage.width, stage.height), turn: clock * (live ? 26 : 8) * RAD,
          color: live ? COLORS[live.pick % COLORS.length][0] : '#ffd1e6', power: 0.16 + 0.4 * showing,
        });
        stamp(back, glow, sx(0), sy(20), 460 * unit, undefined, 0.35);
        for (let i = 0; i < 26; i += 1) {
          const x = (((i * 0.7549 + clock * 0.012 * (1 + (i % 3))) % 1) + 1) % 1 * stage.width;
          const y = (((i * 0.5698 - clock * 0.03 * (1 + (i % 4) * 0.4)) % 1) + 1) % 1 * stage.height;
          back.globalAlpha = 0.16;
          back.fillStyle = '#fff';
          back.beginPath();
          back.arc(x, y, (4 + (i % 5) * 4) * unit, 0, TAU);
          back.fill();
        }
        back.globalAlpha = 1;

        const bump = 0.1 * swing(since, 7, 20);
        const dim = live ? 0.55 : 1;
        place(seat.current, sx(0) + jx, sy(46 + 14 * showing) + jy, 0, unit * (1.12 - 0.12 * showing) * (1 + bump), unit * (1.12 - 0.12 * showing) * (1 - bump));
        if (seat.current) seat.current.style.opacity = lerp(1, dim, showing).toFixed(3);

        for (const slap of list) {
          const node = nodes.current.get(slap.key);
          if (!node) continue;
          const t = clock - slap.at;
          node.style.visibility = 'visible';
          let { x, y, turn, size } = slap;
          let stretch = 0;
          if (slap.hero && t < SHOWN + SLAP) {
            node.style.zIndex = '7';
            const rise = spring(t, 5.4, 10);
            const k = clamp((t - SHOWN) / SLAP);
            const wind = clamp((t - SHOWN + 0.22) / 0.22) * (1 - k);
            const fall = k * k;
            x = lerp(0, slap.x, fall);
            y = lerp(lerp(360, -26, rise), slap.y, fall);
            turn = lerp((1 - Math.min(1, rise)) * -200 + 7 * Math.sin(t * 5), slap.turn, fall);
            size = lerp(1.24 + 0.03 * Math.sin(t * 9), slap.size, fall) + 0.34 * smooth(wind);
            stretch = 0.13 * wobble(t, 5, 12);
          } else if (!slap.hero && t < 0.13) {
            const k = clamp(t / 0.13);
            size = lerp(slap.size * 2.7, slap.size, k * k);
            turn = slap.turn + 40 * (1 - k);
            node.style.zIndex = '7';
          } else {
            if (!slap.hit) land(slap, stage);
            node.style.zIndex = slap.hero ? '4' : '5';
            const settled = t - (slap.hero ? SHOWN + SLAP : 0.13);
            stretch = 0.26 * swing(settled, 7.5, 24);
            const near = slap.key !== list[list.length - 1]?.key ? Math.max(0, 1 - Math.hypot(slap.x - ring.x, slap.y - ring.y) / 260) : 0;
            size *= 1 + near * 0.12 * swing(since, 8, 22) + 0.025 * Math.sin(clock * 2.3 + slap.key);
            turn += 3 * Math.sin(clock * 1.7 + slap.key);
          }
          place(node, sx(x) + jx, sy(y) + jy, turn, size * unit * (1 + stretch), size * unit * (1 - stretch));
        }
        shockwave(front, sx(ring.x), sy(ring.y), SIZE * ring.size * 1.15 * unit, since, 0.42, '#ffffff');
        shockwave(front, sx(ring.x), sy(ring.y), SIZE * ring.size * 1.7 * unit, since - 0.06, 0.55, ring.color);
        for (let i = blobs.length - 1; i >= 0; i -= 1) {
          const blob = blobs[i];
          blob.age += dt;
          if (blob.age > blob.life) { blobs.splice(i, 1); continue; }
          blob.vy += 700 * dt;
          blob.x += blob.vx * dt;
          blob.y += blob.vy * dt;
          front.fillStyle = blob.color;
          front.beginPath();
          front.arc(sx(blob.x), sy(blob.y), blob.size * unit * easeOut(1 - blob.age / blob.life), 0, TAU);
          front.fill();
        }
        sparks.step(front, dt);
      },
    };
  };

  return (
    <World slot={slot} mood="stickers" hint={hint} make={make} label="Three animated stickers slap onto a friend's pond">
      <div ref={seat} className={styles.seat}>
        <LilyPadArt className={styles.pad} />
        <div className={styles.frog}>
          <Frog ref={frog} indices={friend} width="100%" height="100%" visualOffsetY={0}
            placeholder={<div className="absolute inset-0"><FrogSnapshot indices={friend} width="100%" height="100%" visualOffsetY={0} /></div>} />
        </div>
      </div>
      {slaps.map(({ key, pick }) => (
        <span key={key} className={styles.sticker} ref={(node) => { if (node) nodes.current.set(key, node); else nodes.current.delete(key); }}>
          <PondSticker id={shown[pick].id} size={SIZE} />
        </span>
      ))}
    </World>
  );
}
