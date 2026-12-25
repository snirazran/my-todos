'use client';

import { useMemo, useRef, useState } from 'react';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { drawRays, drawTwinkles, PackParticles } from '@/components/ui/packs/packFx';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { playEquip, playGolden, playPackSnap, playPop, playSuccess, playThwip } from '@/lib/catchSounds';
import type { FrogStampIndices } from '@/lib/frogStampEngine';
import { hapticCelebrate, hapticHeavy, hapticImpact } from '@/lib/haptics';
import { DEFAULT_SHOP_SALES } from '@/lib/skins/shopSales';
import { LilyPadArt } from '../PondArt';
import { FlyArt } from '../PrizeArt';
import { drawNumber } from './shatter';
import { World, type Stage, type Touch, type WorldProps } from './World';
import { clamp, easeOut, follow, glowOf, lerp, place, RAD, seeded, shockwave, smooth, spring, stamp, swing, TAU, wobble } from './motion';
import worldStyles from './World.module.css';
import styles from './OfferWorld.module.css';

export type Offer = { slot: 'skin' | 'hat' | 'body' | 'hand_item'; riveIndex: number; name?: string; price?: number; salePrice?: number };
export type OfferMode = 'locked' | 'sale' | 'earned';

const CARD_Y = -40;
const PRICE_Y = 142;
const FROG_Y = -6;
const HITS = 3;
const AUTO = { first: 1.5, next: 0.5 };
const CUT = { hold: 0.12, slam: 0.42, length: 230 };
const WEAR = { fly: 0.62, frog: 0.24 };
const CHAINS = [
  { a: { x: -230, y: -196 }, b: { x: 230, y: 124 } },
  { a: { x: 230, y: -196 }, b: { x: -230, y: 124 } },
];
const LINKS = 17;
const TARGET = { skin: { x: 0, y: 10 }, hat: { x: 0, y: -96 }, body: { x: 0, y: 72 }, hand_item: { x: -72, y: 44 } };

export function OfferWorld({ slot, onDone, item, look, mode, label }: WorldProps & { item: Offer; look: FrogStampIndices; mode: OfferMode; label: string }) {
  const [hint, setHint] = useState<string | null>(null);
  const before = useMemo(() => ({ ...look, [item.slot]: 0 }), [look, item.slot]);
  const after = useMemo(() => ({ ...look, [item.slot]: item.riveIndex }), [look, item.slot, item.riveIndex]);
  const percent = DEFAULT_SHOP_SALES.saleDiscountPercent;
  const price = item.price ?? 0;
  const cut = item.salePrice ?? Math.ceil(price * (1 - percent / 100));
  const card = useRef<HTMLDivElement>(null);
  const flying = useRef<HTMLDivElement>(null);
  const plain = useRef<HTMLDivElement>(null);
  const dressed = useRef<HTMLDivElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  const lock = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const off = useRef<HTMLDivElement>(null);

  const make = (still: boolean) => {
    const sparks = new PackParticles();
    const gold = glowOf('#ffd75e');
    const white = glowOf('#ffffff');
    const random = seeded(31);
    const old = mode === 'sale' && price ? drawNumber(String(price), getComputedStyle(document.body).fontFamily) : null;
    const links = CHAINS.map(() => Array.from({ length: LINKS }, () => ({ vx: (random() - 0.5) * 620, vy: -120 - random() * 420, spin: (random() - 0.5) * 22 })));
    const broken: number[] = [0, 0];
    let hits = 0;
    let hit = -9;
    let freed = 0;
    let sliced = 0;
    let slash = { lean: 0, way: 1, tilt: 0 };
    let worn = still ? -9 : 0;
    let heat = still ? 1 : 0;
    let done = still;
    let danced = -9;
    let asked = false;
    let down: Touch | null = null;
    let last: Stage | null = null;
    let time = 0;
    if (still) onDone();

    const priceTilt = (at: number) => 3 * Math.sin(at * 2.4) * RAD;
    const burst = (x: number, y: number, power: number, colors = ['#ffd75e', '#ffffff']) => {
      if (last) sparks.confetti(last.x + x * last.unit, last.y + y * last.unit, colors, last.unit * power);
    };
    const strike = () => {
      if (mode !== 'locked' || freed || time < 0.5 || time - hit < 0.16) return;
      hits += 1;
      hit = time;
      setHint(null);
      if (hits < HITS) {
        broken[hits - 1] = time;
        playPackSnap();
        hapticImpact();
        burst(0, CARD_Y, 0.6, ['#e8edf5', '#ffffff', '#ffd75e']);
      } else {
        freed = time;
        playPackSnap();
        playGolden();
        hapticHeavy();
        burst(0, CARD_Y, 1.2);
      }
    };
    const slice = (from: Touch, to: Touch) => {
      if (mode !== 'sale' || sliced || time < 0.5) return;
      sliced = time;
      const run = to.x - from.x;
      slash = {
        lean: Math.atan(clamp((to.y - from.y) / (Math.sign(run || 1) * Math.max(40, Math.abs(run))), -0.5, 0.5)),
        way: Math.sign(run || 1),
        tilt: priceTilt(time),
      };
      setHint(null);
      playThwip();
      playPackSnap();
      hapticHeavy();
      burst(0, PRICE_Y, 0.9, ['#ff3f74', '#ffffff', '#ffd75e']);
    };
    return {
      down(at: Touch) {
        down = at;
        strike();
      },
      move(at: Touch) {
        if (down && last && Math.hypot(at.x - down.x, at.y - down.y) > 46 * last.unit) slice(down, at);
      },
      up(at: Touch, tapped: boolean) {
        if (tapped && last) slice({ x: last.x - 120 * last.unit, y: last.y + (PRICE_Y + 34) * last.unit }, { x: last.x + 120 * last.unit, y: last.y + (PRICE_Y - 34) * last.unit });
        if (tapped && done && time - danced > 0.7) {
          danced = time;
          playEquip();
          burst(0, FROG_Y - 40, 0.8);
        }
        down = null;
      },
      frame(dt: number, clock: number, stage: Stage) {
        last = stage;
        time = clock;
        const { unit, back, front } = stage;
        const sx = (x: number) => stage.x + x * unit;
        const sy = (y: number) => stage.y + y * unit;
        if (!asked && !still && clock > 0.75 && mode !== 'earned') {
          asked = true;
          setHint(mode === 'sale' ? price ? 'Slice the price!' : `Tap for ${percent}% off!` : 'Tap to break the lock!');
        }
        if (mode === 'locked' && !freed && clock > AUTO.first && clock - hit > (hits ? AUTO.next : 0)) strike();
        if (mode === 'sale' && !sliced && clock > 2) slice({ x: sx(-120), y: sy(PRICE_Y + 34) }, { x: sx(120), y: sy(PRICE_Y - 34) });
        if (!worn) {
          const ready = mode === 'locked' ? freed && clock - freed > 0.65 : mode === 'sale' ? sliced && clock - sliced > 1.65 : clock > 0.9;
          if (ready) {
            worn = clock;
            playThwip();
          }
        }
        const t = worn > 0 ? clock - worn : worn ? 9 : -1;
        if (!done && t > WEAR.fly) {
          done = true;
          danced = clock;
          playEquip();
          playGolden();
          playSuccess();
          hapticCelebrate();
          burst(0, FROG_Y - 30, 1.3, ['#ffd75e', '#ff9d3c', '#ffffff']);
          onDone();
        }
        const open = mode === 'locked' ? (freed ? 1 : 0.18 * hits) : mode === 'sale' ? (sliced ? 0.75 : 0.25) : 0.7;
        heat += ((done ? 1 : open) - heat) * follow(4, dt);
        stage.light(heat);
        drawRays(back, { x: sx(0), y: sy(CARD_Y + 20), reach: Math.hypot(stage.width, stage.height) * 1.1, turn: clock * 9 * RAD, color: heat > 0.4 ? '#ffe08a' : '#8d96d8', power: 0.12 + 0.44 * heat });
        stamp(back, gold, sx(0), sy(CARD_Y + 20), (480 + 24 * Math.sin(clock * 3)) * unit, undefined, 0.2 + 0.6 * heat);

        const arrive = spring(clock - 0.04, 6, 12);
        const leave = t >= 0 ? clamp(t / 0.3) : 0;
        const knock = swing(clock - hit, 10, 34);
        const free = freed ? swing(clock - freed, 6, 16) : 0;
        const cheer = sliced ? swing(clock - sliced - 0.2, 6, 16) : 0;
        if (card.current) {
          card.current.style.visibility = leave < 1 ? 'visible' : 'hidden';
          const turn = !freed && mode === 'locked' ? 0 : 4 * Math.sin(clock * 1.7);
          place(card.current, sx(knock * 9), sy(CARD_Y + (1 - arrive) * 90 + leave * 40), turn + knock * 5,
            unit * (0.4 + 0.6 * arrive) * (1 + 0.14 * free + 0.1 * cheer) * (1 - leave * 0.5), unit * (0.4 + 0.6 * arrive) * (1 - 0.1 * free - 0.08 * cheer) * (1 - leave * 0.5));
          card.current.style.opacity = String(Math.min(1, clock / 0.12) * (1 - leave));
        }
        if (flying.current) {
          const k = clamp(t / WEAR.fly);
          const show = t >= 0 && k < 1;
          const goal = TARGET[item.slot];
          flying.current.style.visibility = show ? 'visible' : 'hidden';
          if (show) place(flying.current, sx(lerp(0, goal.x, smooth(k))), sy(lerp(CARD_Y, FROG_Y + goal.y, k * k) - 150 * Math.sin(k * Math.PI)), 360 * smooth(k), unit * (1 + 0.3 * Math.sin(k * Math.PI)));
        }
        const up = t >= 0 ? spring(t - WEAR.frog, 6.5, 13) : 0;
        const dance = clock - danced;
        const bounce = swing(dance, 6, 17);
        const twirl = dance < 0.36 && dance > 0 ? Math.cos((dance / 0.36) * TAU) : 1;
        for (const [node, on] of [[plain.current, t >= WEAR.frog && !done], [dressed.current, done]] as const) {
          if (!node) continue;
          node.style.visibility = on ? 'visible' : 'hidden';
          if (on) place(node, sx(0), sy(FROG_Y + (1 - up) * 260 - 40 * Math.max(0, Math.sin(clamp(dance / 0.4) * Math.PI))), 0,
            unit * (Math.abs(twirl) * 0.9 + 0.1) * (1 - 0.13 * bounce), unit * (1 + 0.16 * bounce + 0.012 * Math.sin(clock * 2.6)));
        }
        if (pad.current) {
          pad.current.style.visibility = t >= WEAR.frog - 0.1 ? 'visible' : 'hidden';
          place(pad.current, sx(0), sy(FROG_Y + 128 + (1 - spring(t - WEAR.frog + 0.1, 7, 12)) * 200), 0, unit * (1 + 0.05 * bounce), unit * (1 - 0.08 * bounce));
        }

        if (mode === 'locked' && !worn) {
          CHAINS.forEach(({ a, b }, chain) => {
            const at = broken[chain] || freed;
            const age = at ? clock - at : 0;
            if (age > 1.1) return;
            const drawn = clamp((clock - 0.2 - chain * 0.12) / 0.22);
            for (let i = 0; i < LINKS; i += 1) {
              const along = i / (LINKS - 1);
              if (along > drawn) break;
              const fly = links[chain][i];
              const x = lerp(a.x, b.x, along) + knock * 8 + fly.vx * age;
              const y = CARD_Y + 62 + lerp(a.y, b.y, along) + 14 * Math.sin(along * Math.PI) + (age ? fly.vy * age + 1300 * age * age : 0);
              const angle = Math.atan2(b.y - a.y, b.x - a.x) + fly.spin * age;
              front.save();
              front.globalAlpha = clamp(2.2 - age * 2);
              front.translate(sx(x), sy(y));
              front.rotate(angle);
              front.scale(unit, unit * (i % 2 ? 0.42 : 1));
              for (const [width, color] of [[17, '#2b3350'], [10, '#b9c4dc'], [4, '#f3f6fc']] as const) {
                front.lineWidth = width;
                front.strokeStyle = color;
                front.beginPath();
                front.ellipse(0, 0, 19, 11, 0, 0, TAU);
                front.stroke();
              }
              front.restore();
            }
          });
        }
        if (lock.current) {
          const age = freed ? clock - freed : 0;
          const shown = mode === 'locked' && !still && age < 1 && clock > 0.34;
          lock.current.style.visibility = shown ? 'visible' : 'hidden';
          const slam = 1 + 1.3 * (1 - easeOut((clock - 0.34) / 0.16));
          if (shown) place(lock.current, sx(knock * 14 + age * 60), sy(CARD_Y + 78 + (age ? -340 * age + 1500 * age * age : 0)), knock * 16 + age * 260, unit * slam * (1 + 0.1 * Math.abs(knock)));
        }
        if (mode === 'sale') {
          const cutAge = sliced ? clock - sliced : -1;
          const gone = t >= 0 ? 1 - clamp(t / 0.2) : 1;
          if (old && !still) {
            const enter = spring(clock - 0.25, 7, 14);
            const w = old.width * 0.62;
            const h = old.height * 0.62;
            if (!sliced) {
              front.save();
              front.translate(sx(0), sy(PRICE_Y));
              front.rotate(priceTilt(clock));
              front.scale(unit * enter, unit * enter);
              front.drawImage(old.canvas, -w / 2, -h / 2, w, h);
              front.restore();
            } else if (cutAge < 1) {
              const apart = Math.max(0, cutAge - CUT.hold);
              const gap = 4 * clamp(cutAge / 0.05) + 60 * apart;
              for (const side of [-1, 1]) {
                front.save();
                front.globalAlpha = clamp(1.9 - apart * 2.4);
                front.translate(
                  sx(side * (70 * apart - gap * Math.sin(slash.lean))),
                  sy(PRICE_Y + side * gap * Math.cos(slash.lean) - (side < 0 ? 190 : 40) * apart + 900 * apart * apart),
                );
                front.rotate(side * 1.3 * apart + slash.lean);
                front.scale(unit, unit);
                front.beginPath();
                front.rect(-w, side < 0 ? -h : 0, w * 2, h);
                front.clip();
                front.rotate(slash.tilt - slash.lean);
                front.drawImage(old.canvas, -w / 2, -h / 2, w, h);
                front.restore();
              }
            }
          }
          if (cutAge >= 0 && cutAge < 0.34) {
            const head = CUT.length * (2 * easeOut(cutAge / 0.09) - 1);
            const tail = CUT.length * (2 * easeOut((cutAge - 0.1) / 0.24) - 1);
            const thick = 11 * (1 - clamp((cutAge - 0.1) / 0.24));
            const middle = (head + tail) / 2;
            front.save();
            front.translate(sx(0), sy(PRICE_Y));
            front.rotate(slash.lean);
            front.scale(unit * slash.way, unit);
            front.fillStyle = '#fff';
            front.beginPath();
            front.moveTo(tail, 0);
            front.quadraticCurveTo(middle, -thick, head, 0);
            front.quadraticCurveTo(middle, thick, tail, 0);
            front.fill();
            front.restore();
          }
          const slam = cutAge - CUT.slam;
          if (slam > 0 && slam - dt <= 0) {
            playPop(8);
            hapticImpact();
            burst(0, PRICE_Y, 0.8);
          }
          if (tag.current) {
            const on = !!price && slam > 0 && gone > 0;
            tag.current.style.visibility = on ? 'visible' : 'hidden';
            if (on) place(tag.current, sx(0), sy(PRICE_Y), 0, unit * gone * (1 + 1.4 * wobble(slam, 11, 16)));
          }
          if (off.current) {
            const on = slam > 0.22 && gone > 0;
            off.current.style.visibility = on ? 'visible' : 'hidden';
            if (on) place(off.current, sx(112), sy(CARD_Y - 104), 13 + 10 * swing(slam - 0.22, 5, 15), unit * gone * (1 + 1.6 * wobble(slam - 0.22, 12, 15)));
          }
        }
        if (freed) shockwave(front, sx(0), sy(CARD_Y), 400 * unit, clock - freed, 0.65, '#fff0b0');
        if (done && !still) shockwave(front, sx(0), sy(FROG_Y), 420 * unit, clock - worn - WEAR.fly, 0.75, '#fff0b0');
        if (dance >= 0 && dance < 0.16 && done) stamp(front, white, sx(0), sy(FROG_Y), 620 * unit, undefined, 0.75 * (1 - dance / 0.16));
        if (done) drawTwinkles(front, { box: { x: sx(-170), y: sy(FROG_Y - 170), width: 340 * unit, height: 300 * unit }, unit, time: clock, power: clamp(t - WEAR.fly) });
        sparks.step(front, dt);
      },
    };
  };

  return (
    <World slot={slot} mood="offer" hint={hint} make={make} label={label}>
      <div ref={pad} className={styles.pad}><LilyPadArt /></div>
      <div ref={plain} className={styles.frog}><FrogSnapshot indices={before} width="100%" height="100%" visualOffsetY={0} /></div>
      <div ref={dressed} className={styles.frog}><FrogSnapshot indices={after} width="100%" height="100%" visualOffsetY={0} /></div>
      <div ref={card} className={styles.card}><span><ItemArt item={item} /></span></div>
      <div ref={flying} className={styles.item}><ItemArt item={item} /></div>
      <div ref={lock} className={styles.lock}>
        <svg viewBox="0 0 116 138" fill="none" aria-hidden>
          <path d="M30 62V40a28 28 0 0 1 56 0v22" stroke="#2b3350" strokeWidth="25" />
          <path d="M30 62V40a28 28 0 0 1 56 0v22" stroke="#cfd7e8" strokeWidth="13" />
          <rect x="7" y="56" width="102" height="76" rx="22" fill="#ffc43a" stroke="#5b2f05" strokeWidth="8" />
          <path d="M18 74q2-9 12-9h56q10 0 12 9" stroke="#fff3bf" strokeWidth="6" strokeLinecap="round" />
          <path d="M58 82a10 10 0 0 1 6 18l3 14H49l3-14a10 10 0 0 1 6-18Z" fill="#5b2f05" />
        </svg>
      </div>
      {mode === 'sale' && <>
        <div ref={tag} className={styles.price}>
          <span><FlyArt fill={1.5} /></span>
          <b className={worldStyles.big} style={{ position: 'static' }}><i data-text={cut}>{cut}</i></b>
        </div>
        <div ref={off} className={styles.off}>{percent}%<small>off</small></div>
      </>}
    </World>
  );
}
