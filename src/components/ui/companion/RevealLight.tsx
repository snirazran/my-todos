'use client';

import { useEffect, useRef, type RefObject } from 'react';
import type { MotionValue } from 'framer-motion';
import { clamp, easeOut, follow, lerp, RAD, smooth, stamp, swing, TAU } from '@/components/ui/plus/worlds/motion';
import { drawRays, drawTwinkles, flashProof, PackParticles } from '@/components/ui/packs/packFx';
import styles from './MeetCompanion.module.css';

type Spot = { x: number; y: number };
export type RevealScene = {
  phase: 'belly' | 'friend' | 'over';
  rubs: number;
  belly: Spot;
  frog: number;
  fly: number;
};
type Mote = Spot & { angle: number; far: number; speed: number; size: number; age: number; life: number; inward: boolean };

const SHARP = 1.5;
const CHARGE = 0.52;
const HEAT = [0.24, 0.5, 0.78, 1];
const TRAIL = 0.55;
const STREAKS = Array.from({ length: 13 }, (_, i) => ({
  at: (i / 13) * TAU + 0.16 * Math.sin(i * 7.3),
  wide: 0.055 + 0.05 * ((i * 0.618) % 1),
  long: 0.62 + 0.38 * ((i * 0.381 + 0.2) % 1),
}));

function softGlow(color: string) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ink = canvas.getContext('2d')!;
  const fill = ink.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (let i = 0; i <= 12; i += 1) {
    const k = i / 12;
    fill.addColorStop(k, `rgb(${color} / ${((1 - k * k) ** 2 * Math.exp(-2.6 * k * k)).toFixed(4)})`);
  }
  ink.fillStyle = fill;
  ink.fillRect(0, 0, 256, 256);
  return canvas;
}

export function RevealLight({ scene, mouth, x, y }: {
  scene: RevealScene;
  mouth: RefObject<Spot>;
  x: MotionValue<number>;
  y: MotionValue<number>;
}) {
  const rear = useRef<HTMLCanvasElement>(null);
  const fore = useRef<HTMLCanvasElement>(null);
  const live = useRef(scene);
  useEffect(() => { live.current = scene; });

  useEffect(() => {
    const canvases = [rear.current!, fore.current!];
    const [back, front] = canvases.map((canvas) => flashProof(canvas.getContext('2d')!));
    const warm = softGlow('255 196 66');
    const white = softGlow('255 246 206');
    const sparks = new PackParticles();
    let motes: Mote[] = [];
    let trail: Array<Spot & { age: number }> = [];
    let width = 0;
    let height = 0;
    let clock = 0;
    let previous = 0;
    let heat = 0;
    let fade = 1;
    let rubs = live.current.rubs;
    let tapped = -9;
    let freed = -1;
    let burst = false;
    let owed = 0;

    const measure = () => {
      width = canvases[0].clientWidth;
      height = canvases[0].clientHeight;
      const scale = Math.min(SHARP, window.devicePixelRatio || 1);
      for (const ink of [back, front]) {
        ink.canvas.width = Math.round(width * scale);
        ink.canvas.height = Math.round(height * scale);
        ink.setTransform(scale, 0, 0, scale, 0, 0);
        ink.lineCap = 'round';
      }
    };
    const resize = new ResizeObserver(measure);
    resize.observe(canvases[0]);
    measure();

    const throwMote = (from: Spot, size: number, inward: boolean, quick = 1) => {
      const angle = Math.random() * TAU;
      motes.push({
        ...from, angle, far: size * (inward ? 1.1 + Math.random() * 0.7 : 0.32), speed: size * (0.3 + Math.random() * 0.5) * quick,
        size: 5 + Math.random() * 9, age: 0, life: inward ? 0.3 + Math.random() * 0.2 : 0.8 + Math.random() * 0.7, inward,
      });
    };

    const streaks = (at: Spot, size: number, reach: number, power: number) => {
      if (power < 0.01) return;
      for (const [index, { at: base, wide, long }] of STREAKS.entries()) {
        const angle = base + clock * 0.16 + 0.05 * Math.sin(clock * 1.3 + index);
        const length = reach * (long + 0.1 * Math.sin(clock * 2.1 + index * 1.9));
        const paint = front.createRadialGradient(at.x, at.y, size * 0.36, at.x, at.y, length * 0.96);
        paint.addColorStop(0, 'rgb(255 206 92 / 0)');
        paint.addColorStop(0.18, 'rgb(255 214 110 / .85)');
        paint.addColorStop(0.5, 'rgb(255 198 76 / .34)');
        paint.addColorStop(0.78, 'rgb(255 190 60 / .08)');
        paint.addColorStop(1, 'rgb(255 186 50 / 0)');
        front.fillStyle = paint;
        for (const spread of [1, 0.62, 0.3]) {
          front.globalAlpha = (power / 3) * (0.75 + 0.25 * Math.sin(clock * 2.7 + index * 2.3));
          front.beginPath();
          front.moveTo(at.x, at.y);
          front.lineTo(at.x + Math.cos(angle - wide * spread) * length, at.y + Math.sin(angle - wide * spread) * length);
          front.lineTo(at.x + Math.cos(angle + wide * spread) * length, at.y + Math.sin(angle + wide * spread) * length);
          front.fill();
        }
      }
      front.globalAlpha = 1;
    };

    const drawMotes = (dt: number) => {
      motes = motes.filter((mote) => {
        mote.age += dt;
        const k = mote.age / mote.life;
        if (k >= 1) return false;
        const far = mote.inward ? mote.far * (1 - k * k) : mote.far + mote.speed * easeOut(k);
        const px = mote.x + Math.cos(mote.angle) * far * 1.15;
        const py = mote.y + Math.sin(mote.angle) * far * 0.8 - (mote.inward ? 0 : 34 * k * k);
        const shine = mote.inward ? clamp(k * 5) : Math.sin(Math.PI * Math.sqrt(k));
        stamp(front, warm, px, py, mote.size * 4.4, undefined, 0.75 * shine);
        stamp(front, white, px, py, mote.size * 1.5, undefined, shine);
        return true;
      });
    };

    const beam = (from: Spot, to: Spot, size: number, power: number) => {
      if (power < 0.01) return;
      const paint = front.createLinearGradient(0, from.y, 0, to.y);
      paint.addColorStop(0, 'rgb(255 240 190 / .95)');
      paint.addColorStop(0.5, 'rgb(255 208 92 / .5)');
      paint.addColorStop(1, 'rgb(255 190 60 / 0)');
      front.fillStyle = paint;
      for (const spread of [1, 0.74, 0.5, 0.28]) {
        front.globalAlpha = power * 0.32;
        front.beginPath();
        front.moveTo(from.x - size * 0.13 * spread, from.y);
        front.lineTo(from.x + size * 0.13 * spread, from.y);
        front.lineTo(to.x + size * 0.72 * spread, to.y);
        front.lineTo(to.x - size * 0.72 * spread, to.y);
        front.fill();
      }
      front.globalAlpha = 1;
    };

    let request = requestAnimationFrame(function paint(now) {
      request = requestAnimationFrame(paint);
      const dt = Math.min(0.05, previous ? Math.max(0, (now - previous) / 1000) : 0);
      previous = now;
      clock += dt;
      const { phase, rubs: count, belly, frog, fly } = live.current;
      back.clearRect(0, 0, width, height);
      front.clearRect(0, 0, width, height);
      front.globalCompositeOperation = 'lighter';
      if (count !== rubs) {
        rubs = count;
        tapped = clock;
        for (let i = 0; i < 6 + rubs * 4; i += 1) throwMote(belly, frog, false, 1.7);
      }
      if (phase === 'over') fade = Math.max(0, fade - dt / 0.4);
      if (!fade) return;

      if (phase === 'belly') {
        heat += (HEAT[Math.min(rubs, 3)] - heat) * follow(6, dt);
        const kick = swing(clock - tapped, 5, 10);
        const charge = rubs > 2 ? smooth((clock - tapped) / CHARGE) : 0;
        const breath = Math.sin(clock * (2.6 + 2.4 * heat));
        const reach = frog * (0.95 + 0.85 * heat) * (1 + 0.14 * kick) * (1 - 0.3 * charge);
        stamp(front, warm, belly.x, belly.y, reach * 2.3, reach * 1.9, (0.2 + 0.28 * heat) * (1 + 0.1 * breath + 0.4 * kick));
        streaks(belly, frog, reach * 1.25, (0.16 + 0.75 * heat * heat) * (1 + 0.12 * breath + 0.5 * kick));
        stamp(front, white, belly.x, belly.y, frog * (0.5 + 0.5 * charge), undefined, 0.75 * charge);
        owed += dt * (charge ? 70 : 3 + 13 * heat);
        while (owed > 1) {
          owed -= 1;
          throwMote(belly, frog, charge > 0);
        }
      }

      if (phase !== 'belly') {
        if (freed < 0) {
          freed = clock;
          motes = motes.filter((mote) => !mote.inward);
          for (let i = 0; i < 22; i += 1) throwMote(mouth.current, frog, false, 2.6);
        }
        const since = clock - freed;
        const at = { x: x.get(), y: y.get() };
        const grown = easeOut((since - 0.1) / 0.6);
        const power = grown * fade;
        const reach = Math.hypot(width, height) * 0.62 * grown;
        if (reach > 1) {
          const sun = back.createRadialGradient(at.x, at.y, 0, at.x, at.y, reach);
          sun.addColorStop(0, 'rgb(255 236 160 / 1)');
          sun.addColorStop(0.45, 'rgb(255 214 110 / .55)');
          sun.addColorStop(1, 'rgb(255 200 90 / 0)');
          drawRays(back, { x: at.x, y: at.y, reach, turn: since * 11 * RAD, color: sun, power: power * lerp(0.95, 0.55, smooth((since - 0.7) / 0.9)) });
          stamp(back, warm, at.x, at.y, fly * 2.9, undefined, 0.85 * power);
        }

        const open = mouth.current;
        const flare = 1 - smooth(since / 0.7);
        if (flare > 0) {
          const size = lerp(frog * 1.2, Math.max(width, height) * 1.7, easeOut(since / 0.6));
          stamp(front, warm, open.x, open.y, size, undefined, 0.85 * flare);
          stamp(front, white, open.x, open.y, lerp(frog, frog * 2.4, easeOut(since / 0.4)), undefined, 1 - smooth(since / 0.42));
        }
        beam(open, { x: open.x, y: Math.min(at.y - fly * 0.7, open.y - frog * 0.4) }, frog, clamp(since / 0.06) * (1 - smooth((since - 0.35) / 0.55)));

        if (since < 1.5) trail.push({ ...at, age: 0 });
        trail = trail.filter((dot) => (dot.age += dt) < TRAIL);
        for (const [wide, alpha, color] of [[34, 0.12, '#ffb52e'], [17, 0.28, '#ffd35c'], [6, 0.9, '#fffbe6']] as const) {
          front.strokeStyle = color;
          for (let i = 1; i < trail.length; i += 1) {
            const k = 1 - trail[i].age / TRAIL;
            const moved = Math.hypot(trail[i].x - trail[i - 1].x, trail[i].y - trail[i - 1].y);
            front.globalAlpha = alpha * k * clamp(moved / 3);
            front.lineWidth = Math.max(0.5, wide * k);
            front.beginPath();
            front.moveTo(trail[i - 1].x, trail[i - 1].y);
            front.lineTo(trail[i].x, trail[i].y);
            front.stroke();
          }
        }
        front.globalAlpha = 1;
        if (since < 0.85 && since > 0.05) sparks.sparks(at.x, at.y, 1.2);
        if (since > 0.8 && !burst) {
          burst = true;
          sparks.confetti(at.x, at.y, ['#ffd75e', '#ffffff', '#ff9fb8'], clamp(width / 393, 0.8, 1.2));
        }
        front.globalCompositeOperation = 'source-over';
        drawTwinkles(front, {
          box: { x: at.x - fly / 2, y: at.y - fly / 2, width: fly, height: fly }, unit: 1, time: clock, power: clamp((since - 1) / 0.5) * fade,
        });
        front.globalCompositeOperation = 'lighter';
      }
      drawMotes(dt);
      front.globalCompositeOperation = 'source-over';
      sparks.step(front, dt);
    });

    return () => {
      cancelAnimationFrame(request);
      resize.disconnect();
      for (const canvas of canvases) canvas.width = canvas.height = 0;
    };
  }, [mouth, x, y]);

  return (
    <>
      <canvas ref={rear} aria-hidden className={styles.rays} />
      <canvas ref={fore} aria-hidden className={styles.shine} />
    </>
  );
}
