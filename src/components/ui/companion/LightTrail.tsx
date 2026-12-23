'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import styles from './LightTrail.module.css';

export type Tint = readonly [string, string];
type Dust = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; spin: number; star: boolean; tone: number };

const MARGIN = 64;
const STEP = 3;
const TONES = 8;
const PULSE_S = 0.55;
const FADE_S = 1;
const MAX_STEP_S = 0.05;

const parse = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const between = (low: number, high: number) => low + Math.random() * (high - low);

function layer(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function glowSprite([r, g, b]: number[]) {
  const canvas = layer(96, 96);
  const ink = canvas.getContext('2d')!;
  const fill = ink.createRadialGradient(48, 48, 0, 48, 48, 48);
  fill.addColorStop(0, `rgb(${r} ${g} ${b} / 1)`);
  fill.addColorStop(0.35, `rgb(${r} ${g} ${b} / .42)`);
  fill.addColorStop(1, `rgb(${r} ${g} ${b} / 0)`);
  ink.fillStyle = fill;
  ink.fillRect(0, 0, 96, 96);
  return canvas;
}

function starSprite(tone: number[]) {
  const canvas = glowSprite(tone);
  const ink = canvas.getContext('2d')!;
  ink.translate(48, 48);
  ink.fillStyle = '#fffdf0';
  ink.beginPath();
  for (let i = 0; i < 4; i += 1) {
    const angle = (i * Math.PI) / 2;
    ink.lineTo(Math.cos(angle) * 40, Math.sin(angle) * 40);
    ink.lineTo(Math.cos(angle + Math.PI / 4) * 8, Math.sin(angle + Math.PI / 4) * 8);
  }
  ink.fill();
  return canvas;
}

export function LightTrail({ d, tint, view, progress, rest = false, onGone, className, style }: {
  d: string;
  tint: Tint;
  view: { x: number; y: number; w: number; h: number };
  progress: () => number;
  rest?: boolean;
  onGone?: () => void;
  className?: string;
  style?: CSSProperties;
}) {
  const halo = useRef<HTMLCanvasElement>(null);
  const ribbon = useRef<HTMLCanvasElement>(null);
  const sky = useRef<HTMLCanvasElement>(null);
  const glow = useRef<HTMLSpanElement>(null);
  const live = useRef({ progress, onGone });
  useEffect(() => { live.current = { progress, onGone }; });
  const { x: left, y: top, w, h } = view;
  const [from, to] = tint;

  useEffect(() => {
    const haze = halo.current?.getContext('2d');
    const ink = ribbon.current?.getContext('2d');
    const page = sky.current?.getContext('2d');
    const box = glow.current?.offsetWidth;
    if (!haze || !ink || !page || !box) return;
    const scale = box / w;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    for (const [on, sharpness] of [[haze, 0.5], [ink, ratio], [page, Math.min(1.25, ratio)]] as const) {
      const unit = scale * sharpness;
      on.canvas.width = Math.round((w + MARGIN * 2) * unit);
      on.canvas.height = Math.round((h + MARGIN * 2) * unit);
      on.setTransform(unit, 0, 0, unit, (MARGIN - left) * unit, (MARGIN - top) * unit);
    }
    ink.lineCap = 'round';
    ink.lineJoin = 'round';

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    const length = path.getTotalLength();
    const count = Math.max(2, Math.ceil(length / STEP));
    const points = Array.from({ length: count + 1 }, (_, i) => path.getPointAtLength((i / count) * length));
    const a = parse(from);
    const b = parse(to);
    const tones = Array.from({ length: TONES }, (_, i) => a.map((value, k) => Math.round(value + (b[k] - value) * (i / (TONES - 1)))));
    const glows = tones.map(glowSprite);
    const stars = tones.map(starSprite);
    const toneAt = (i: number) => Math.round((0.5 - 0.5 * Math.cos((i / count) * Math.PI * 2)) * (TONES - 1));
    const wide = (i: number) => 1 + 0.28 * Math.sin((i / count) * Math.PI * 6);

    const stamp = (on: CanvasRenderingContext2D, sprite: HTMLCanvasElement, x: number, y: number, size: number, alpha: number, spin = 0) => {
      on.save();
      on.globalAlpha = alpha;
      on.translate(x, y);
      if (spin) on.rotate(spin);
      on.drawImage(sprite, -size / 2, -size / 2, size, size);
      on.restore();
    };

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dust: Dust[] = [];
    const shed = (i: number, burst: boolean) => {
      if (still) return;
      const at = points[i];
      dust.push({
        x: at.x + between(-5, 5), y: at.y + between(-5, 5),
        vx: between(-16, 16), vy: burst ? between(-46, -10) : between(-12, 20),
        age: 0, life: between(0.55, 1.25), size: between(9, burst ? 24 : 20), spin: between(0, 1.5),
        star: Math.random() < 0.55, tone: toneAt(i),
      });
    };

    let drawn = 0;
    const lay = (upTo: number) => {
      for (; drawn < upTo; drawn += 1) {
        const p = points[drawn];
        const q = points[drawn + 1];
        const tone = toneAt(drawn);
        if (drawn % 2) stamp(haze, glows[tone], q.x, q.y, 58, 0.21);
        ink.globalCompositeOperation = 'destination-over';
        ink.strokeStyle = `rgb(${tones[tone].join(' ')})`;
        ink.lineWidth = 9.5 * wide(drawn);
        ink.beginPath();
        ink.moveTo(p.x, p.y);
        ink.lineTo(q.x, q.y);
        ink.stroke();
        ink.globalCompositeOperation = 'source-over';
        ink.strokeStyle = '#fffbe6';
        ink.lineWidth = 4.2 * wide(drawn);
        ink.beginPath();
        ink.moveTo(p.x, p.y);
        ink.lineTo(q.x, q.y);
        ink.stroke();
        if (drawn % 4 === 0) shed(drawn, false);
      }
    };

    let wiped = 0;
    const wipe = (upTo: number) => {
      for (const each of [haze, ink]) each.globalCompositeOperation = 'destination-out';
      for (; wiped < Math.min(upTo, count); wiped += 1) {
        const at = points[wiped];
        stamp(haze, glows[0], at.x, at.y, 96, 1);
        stamp(ink, glows[0], at.x, at.y, 40, 1);
        if (wiped % 5 === 0) shed(wiped, true);
      }
      for (const each of [haze, ink]) each.globalCompositeOperation = 'source-over';
    };

    let frame = 0;
    let last = performance.now();
    let started = false;
    let ended = -1;
    let twinkle = 0;
    const tick = (now: number) => {
      const dt = Math.min(MAX_STEP_S, Math.max(0, (now - last) / 1000));
      last = now;
      const shown = live.current.progress();
      if (ended < 0) {
        if (shown >= 0) {
          started = true;
          lay(Math.min(count, Math.round(shown * count)));
          if (shown >= 1) ended = 0;
        } else if (started) {
          ended = PULSE_S;
        }
      } else {
        ended += dt;
        if (rest) {
          twinkle -= dt;
          if (twinkle <= 0 && drawn) {
            twinkle = 0.16;
            shed(Math.floor(Math.random() * drawn), true);
          }
        } else if (ended > PULSE_S) {
          wipe(Math.round(((ended - PULSE_S) / FADE_S) * drawn));
        }
      }
      if (ended >= 0 && !still && glow.current) {
        const pulse = ended < PULSE_S ? Math.sin((ended / PULSE_S) * Math.PI) : 0;
        glow.current.style.transform = `scale(${1 + pulse * 0.035})`;
      }
      page.clearRect(left - MARGIN, top - MARGIN, w + MARGIN * 2, h + MARGIN * 2);
      page.globalCompositeOperation = 'lighter';
      if (ended < 0 && drawn) {
        const head = points[drawn];
        stamp(page, glows[toneAt(drawn)], head.x, head.y, 92, 0.85);
      }
      page.globalCompositeOperation = 'source-over';
      for (let i = dust.length - 1; i >= 0; i -= 1) {
        const mote = dust[i];
        mote.age += dt;
        if (mote.age >= mote.life) {
          dust.splice(i, 1);
          continue;
        }
        mote.vy += 16 * dt;
        mote.x += mote.vx * dt;
        mote.y += mote.vy * dt;
        const t = mote.age / mote.life;
        const shine = Math.sin(Math.min(1, t * 1.15) * Math.PI) * (0.75 + 0.25 * Math.sin(mote.age * 22 + mote.spin * 9));
        stamp(page, (mote.star ? stars : glows)[mote.tone], mote.x, mote.y, mote.size * (mote.star ? 1 : 0.7), Math.max(0, shine), mote.star ? mote.spin * 0.3 : 0);
      }
      if (ended > PULSE_S + FADE_S && !rest && !dust.length) {
        live.current.onGone?.();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [d, from, to, left, top, w, h, rest]);

  const share = (value: number, of: number) => `${(value / of) * 100}%`;
  const spread = {
    left: share(-MARGIN, w), top: share(-MARGIN, h), width: share(w + MARGIN * 2, w), height: share(h + MARGIN * 2, h),
  };
  return (
    <span aria-hidden className={cn(styles.trail, className)} style={{ aspectRatio: `${w} / ${h}`, ...style }}>
      <span ref={glow} className={styles.glow}>
        {[halo, ribbon, sky].map((layer, i) => <canvas key={i} ref={layer} style={spread} />)}
      </span>
    </span>
  );
}
