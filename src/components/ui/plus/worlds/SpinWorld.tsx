'use client';

import { useMemo, useRef, useState } from 'react';
import { itemArtSmall } from '@/components/ui/skins/ItemArt';
import { drawRays, PackParticles } from '@/components/ui/packs/packFx';
import { playGolden, playNotch, playPackSnap, playPop, playSuccess, playThwip } from '@/lib/catchSounds';
import { hapticCelebrate, hapticHeavy, hapticImpact, hapticTick } from '@/lib/haptics';
import { PLUS_PERKS } from '@/lib/plusPaywall';
import { refreshes } from './samples';
import { shatter, type Shard } from './shatter';
import { World, type Stage, type WorldProps } from './World';
import { clamp, easeOut, follow, glowOf, lerp, place, RAD, shockwave, smooth, spring, stamp, swing, TAU } from './motion';
import styles from './SpinWorld.module.css';

const AD = { width: 270, height: 330 };
const AD_LAND = 0.42;
const AUTO_SMASH = 2.3;
const SPIN = { wait: 0.45, run: 1.05, stagger: 0.34, rest: 1.25 };
const MACHINE_Y = 4;

function drawAd(font: string) {
  const canvas = document.createElement('canvas');
  const scale = 2;
  canvas.width = AD.width * scale;
  canvas.height = AD.height * scale;
  const ink = canvas.getContext('2d')!;
  ink.scale(scale, scale);
  const panel = (x: number, y: number, w: number, h: number, r: number, color: string) => {
    ink.fillStyle = color;
    ink.beginPath();
    ink.roundRect(x, y, w, h, r);
    ink.fill();
  };
  panel(0, 0, AD.width, AD.height, 30, '#4b5563');
  panel(9, 9, AD.width - 18, AD.height - 18, 23, '#cbd2dc');
  panel(9, 9, AD.width - 18, 204, 23, '#aab3c1');
  ink.fillStyle = '#eef1f5';
  ink.beginPath();
  ink.arc(AD.width / 2, 112, 44, 0, TAU);
  ink.fill();
  ink.fillStyle = '#6b7687';
  ink.beginPath();
  ink.moveTo(AD.width / 2 - 13, 90);
  ink.lineTo(AD.width / 2 + 25, 112);
  ink.lineTo(AD.width / 2 - 13, 134);
  ink.closePath();
  ink.fill();
  panel(24, 24, 62, 36, 10, '#5b6575');
  ink.fillStyle = '#fff';
  ink.font = `900 23px ${font}`;
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  ink.fillText('AD', 55, 43);
  panel(28, 278, AD.width - 56, 14, 7, '#eef1f5');
  return canvas;
}

export function SpinWorld({ slot, onDone, trade }: WorldProps & { trade: boolean }) {
  const [hint, setHint] = useState<string | null>(null);
  const [spins, setSpins] = useState(0);
  const total = trade ? 3 : Number(PLUS_PERKS.shopRefresh.plus);
  const pool = useMemo(() => {
    const rows = refreshes.slice(0, 4);
    return trade ? [rows.flat()] : [0, 1, 2].map((reel) => [...rows.map((row) => row[reel]), ...rows.map((row) => row[(reel + 1) % 3])]);
  }, [trade]);
  const machine = useRef<HTMLDivElement>(null);
  const lever = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const reels = useRef<Array<HTMLDivElement | null>>([]);
  const wide = trade ? 250 : 330;

  const make = (still: boolean) => {
    const font = getComputedStyle(document.body).fontFamily;
    const sparks = new PackParticles();
    const gold = glowOf('#ffd75e');
    const bulbOn = glowOf('#fff3b0');
    const ad = still ? null : drawAd(font);
    const cell = trade ? 128 : 104;
    const states = pool.map((items) => ({ at: 0, from: 0, to: 0, speed: 0, landed: -9, tick: 0, size: items.length }));
    let shards: Shard[] = [];
    let smashed = still ? -9 : 0;
    let landed = false;
    let spun = still ? total : 0;
    let begun = still ? -9 : 0;
    let settled = still ? -9 : 0;
    let pulled = -9;
    let ended = still ? -9 : 0;
    let heat = still ? 1 : 0;
    let nudged = false;
    let last: Stage | null = null;
    let time = 0;
    if (still) {
      setSpins(total);
      onDone();
    }
    const smash = () => {
      if (smashed || !landed || !ad || !last) return;
      smashed = time;
      shards = shatter({ canvas: ad, width: AD.width, height: AD.height }, 5, 6);
      sparks.confetti(last.x, last.y, ['#ffffff', '#ffd75e', '#ff8fb0'], last.unit * 1.2);
      playPackSnap();
      hapticHeavy();
      setHint(null);
    };
    const pull = () => {
      if (!settled && begun) return;
      begun = time;
      settled = 0;
      pulled = time;
      spun += 1;
      states.forEach((reel, index) => {
        reel.from = reel.at;
        reel.to = Math.round(reel.at) + reel.size * (2 + index) + 1 + ((spun * 2 + index) % 3);
        reel.landed = 0;
      });
      setSpins(Math.min(total, spun));
      setHint(null);
      playThwip();
      hapticImpact();
    };
    return {
      up(_: unknown, tapped: boolean) {
        if (!smashed) smash();
        else if (tapped && time - smashed > SPIN.wait) pull();
      },
      frame(dt: number, clock: number, stage: Stage) {
        last = stage;
        time = clock;
        const { unit, back, front } = stage;
        const sx = (x: number) => stage.x + x * unit;
        const sy = (y: number) => stage.y + y * unit;

        if (!still && !landed && clock > AD_LAND) {
          landed = true;
          playPop(0);
          hapticHeavy();
        }
        if (landed && !nudged && clock > 0.95) {
          nudged = true;
          setHint('Tap to smash the ad!');
        }
        if (landed && !smashed && clock > AUTO_SMASH) smash();
        if (smashed > 0 && !begun && clock - smashed > SPIN.wait) pull();
        if (settled > 0 && spun < total && clock - settled > SPIN.rest) pull();

        let running = 0;
        states.forEach((reel, index) => {
          if (reel.landed || begun <= 0) return;
          const length = SPIN.run + index * SPIN.stagger;
          const k = clamp((clock - begun - 0.12) / length);
          const eased = k < 1 ? 1 - (1 - k) ** 2.4 : 1;
          const before = reel.at;
          reel.at = lerp(reel.from, reel.to, eased);
          reel.speed = (reel.at - before) / Math.max(dt, 0.001);
          running += 1;
          if (Math.floor(reel.at) !== reel.tick && k < 1) {
            reel.tick = Math.floor(reel.at);
            if (index === states.length - 1 || !states[index + 1]?.speed) playNotch();
          }
          if (k >= 1) {
            reel.at %= reel.size;
            reel.landed = clock;
            reel.speed = 0;
            running -= 1;
            playPop(2 + index * 2);
            hapticImpact();
            sparks.confetti(sx((index - (states.length - 1) / 2) * 96), sy(MACHINE_Y), ['#ffd75e', '#ffffff'], unit * 0.5);
          }
        });
        if (begun > 0 && !settled && !running && states.every((reel) => reel.landed)) {
          settled = clock;
          playSuccess();
          hapticTick();
          sparks.confetti(sx(0), sy(MACHINE_Y - 60), ['#ffd75e', '#ff9d3c', '#ffffff', '#ff8fb0'], unit * (0.8 + 0.2 * Math.min(spun, 3)));
          if (spun >= total && !ended) {
            ended = clock;
            playGolden();
            hapticCelebrate();
            onDone();
          }
          if (spun >= total) setHint('Tap to spin again');
        }

        const win = settled ? Math.max(0, 1 - (clock - settled) / 1.6) : 0;
        heat += ((smashed ? 0.3 + 0.7 * clamp(spun / total) : 0) - heat) * follow(3, dt);
        stage.light(heat);
        drawRays(back, { x: sx(0), y: sy(MACHINE_Y), reach: Math.hypot(stage.width, stage.height) * 1.1, turn: clock * (running ? 40 : 9) * RAD, color: heat > 0.5 ? '#ffe08a' : '#ff8fb0', power: 0.12 + 0.36 * heat + 0.3 * win });
        stamp(back, gold, sx(0), sy(MACHINE_Y), 620 * unit, undefined, 0.5 * heat + 0.3 * win);

        const since = smashed > 0 ? clock - smashed : smashed ? 9 : -1;
        const alive = since >= 0 ? spring(since, 5.5, 15) : 0;
        const buzz = running ? Math.sin(clock * 70) * 1.6 : 0;
        const jolt = Math.max(...states.map((reel) => (reel.landed ? swing(clock - reel.landed, 9, 26) : 0)));
        const lean = trade ? 0 : -14;
        const size = unit * (0.86 + 0.14 * alive);
        place(machine.current, sx(lean + buzz), sy(MACHINE_Y + 6 * jolt), 0, size * (1 + 0.03 * jolt), size * (1 - 0.04 * jolt));
        const drop = clamp((clock - pulled) / 0.16) * (1 - smooth((clock - pulled - 0.2) / 0.5));
        const arm = lerp(-62, 58, drop);
        const armX = sx(lean) + (wide / 2 + 21) * size;
        place(lever.current, armX - 6 * size, sy(MACHINE_Y) + (arm / 2) * size, 0, size, size * Math.max(0.12, Math.abs(arm) / 100));
        place(knob.current, armX - 6 * size, sy(MACHINE_Y) + arm * size, 0, size * (1 + 0.1 * drop));

        states.forEach((reel, index) => {
          const node = reels.current[index];
          if (!node) return;
          const settle = reel.landed ? 9 * swing(clock - reel.landed, 8, 22) : 0;
          const smear = clamp(Math.abs(reel.speed) / 22);
          Array.from(node.children).forEach((child, position) => {
            const image = child as HTMLElement;
            let offset = position - (reel.at % reel.size);
            if (offset < -reel.size / 2) offset += reel.size;
            if (offset > reel.size / 2) offset -= reel.size;
            const seen = Math.abs(offset) < 1.6;
            image.style.visibility = seen ? 'visible' : 'hidden';
            if (!seen) return;
            const proud = !offset && win ? 1 + 0.16 * Math.abs(Math.sin((clock - settled) * 7)) * win : 1;
            image.style.transform = `translate3d(0, ${(-offset * cell + settle).toFixed(1)}px, 0) scale(${(proud * (1 - 0.14 * smear)).toFixed(3)}, ${(proud * (1 + 0.5 * smear)).toFixed(3)})`;
            image.style.opacity = String(1 - 0.35 * smear);
          });
          node.toggleAttribute('data-won', !!settled);
        });

        if (since >= 0) {
          const bulbs = trade ? 18 : 24;
          for (let i = 0; i < bulbs; i += 1) {
            const w = wide / 2 - 4;
            const h = 103;
            const along = (i / bulbs) * 4 * (w + h);
            const [x, y] = along < 2 * w ? [along - w, -h] : along < 2 * w + 2 * h ? [w, along - 2 * w - h]
              : along < 4 * w + 2 * h ? [w - (along - 2 * w - 2 * h), h] : [-w, h - (along - 4 * w - 2 * h)];
            const lit = win > 0 ? Math.sin(clock * 22 + i * Math.PI) > 0 : running ? (Math.floor(clock * 18) + i) % 3 === 0 : (Math.floor(clock * 3) + i) % 2 === 0;
            const px = sx(lean + buzz) + x * size;
            const py = sy(MACHINE_Y + 6 * jolt) + (y + 10) * size;
            if (y === -h && Math.abs(x) < 116) continue;
            if (Math.abs(x) > w - 20 && Math.abs(y) > h - 20) continue;
            front.fillStyle = lit ? '#fffbe0' : '#c9780f';
            front.beginPath();
            front.arc(px, py, 4.6 * size, 0, TAU);
            front.fill();
            if (lit) stamp(front, bulbOn, px, py, 30 * size, undefined, 0.8);
          }
          shockwave(front, sx(0), sy(MACHINE_Y), 380 * unit, since, 0.6);
        }

        if (!smashed && ad) {
          const fall = clamp(clock / AD_LAND);
          const thud = swing(clock - AD_LAND, 8, 20);
          const y = lerp(-520, 0, fall * fall);
          const nag = clock > 1 ? Math.max(0, Math.sin(clock * 5)) ** 8 * 0.03 : 0;
          back.fillStyle = `rgba(12, 6, 16, ${(0.55 * fall).toFixed(3)})`;
          back.fillRect(0, 0, stage.width, stage.height);
          front.save();
          front.translate(sx(0), sy(y) + 10 * thud * unit);
          front.rotate((-3 + 5 * thud) * RAD);
          front.scale(unit * (1 + 0.09 * thud + nag), unit * (1 - 0.1 * thud + nag));
          front.shadowColor = 'rgba(0,0,0,.4)';
          front.shadowBlur = 30;
          front.shadowOffsetY = 14;
          front.drawImage(ad, -AD.width / 2, -AD.height / 2, AD.width, AD.height);
          front.shadowColor = 'transparent';
          front.fillStyle = '#4b5563';
          front.font = `900 34px ${font}`;
          front.textAlign = 'center';
          front.textBaseline = 'middle';
          front.fillText(`0:${String(30 - Math.floor(Math.max(0, clock - AD_LAND))).padStart(2, '0')}`, 0, 82);
          front.fillStyle = '#6b7687';
          front.beginPath();
          front.roundRect(28 - AD.width / 2, 278 - AD.height / 2, Math.max(14, (AD.width - 56) * 0.05 * clamp((clock - AD_LAND) / 2)), 14, 7);
          front.fill();
          front.restore();
        } else if (since < 1.6 && shards.length) {
          for (const shard of shards) {
            const y = shard.y + shard.vy * since + 1150 * since * since;
            front.save();
            front.globalAlpha = clamp(2.6 - since * 1.8);
            front.translate(sx(shard.x + shard.vx * since * 1.2), sy(y));
            front.rotate(shard.spin * since);
            front.scale(unit, unit);
            front.drawImage(shard.art, -shard.w / 2, -shard.h / 2, shard.w, shard.h);
            front.restore();
          }
          if (since < 0.16) stamp(front, bulbOn, sx(0), sy(0), 900 * unit * easeOut(since / 0.1), undefined, 1 - since / 0.16);
        }
        sparks.step(front, dt);
      },
    };
  };

  return (
    <World slot={slot} mood="spin" hint={hint} make={make} label={trade ? 'An ad shatters and the trade spins again for free' : 'An ad shatters and the shop spins to new picks'}>
      <div ref={lever} className={styles.lever} />
      <div ref={machine} className={styles.machine} data-solo={trade || undefined}>
        <div className={styles.foot} />
        <div className={styles.body} />
        <div className={styles.sign}>No ads!</div>
        <div className={styles.reels}>
          {pool.map((items, reel) => (
            <div key={reel} ref={(node) => { reels.current[reel] = node; }} className={styles.reel}>
              {items.map((item, index) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={index} src={itemArtSmall(item)} alt="" draggable={false} />
              ))}
            </div>
          ))}
        </div>
        <div className={styles.tokens}>{Array.from({ length: total }, (_, index) => <span key={index} data-on={index < spins || undefined} />)}</div>
      </div>
      <div ref={knob} className={styles.knob} />
    </World>
  );
}
