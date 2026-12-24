'use client';

import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { playPackSnap, playPackTear } from '@/lib/catchSounds';
import { hapticImpact, hapticTick } from '@/lib/haptics';
import {
  createPackPainter,
  loadPackImages,
  placePackPoint,
  stripRest,
  type PackPainter,
  type PackPose,
  type StripPose,
} from '@/lib/packs/packRenderer';
import { PACK_RATIO, PACK_TEAR, PACK_TIERS, type PackTier } from '@/lib/packs/tiers';
import { cn } from '@/lib/utils';
import { PackArt } from './PackArt';
import { drawBeams, drawTear, PackParticles } from './packFx';

const LOAD = 0.2;
const TEAR = 0.42;
const REACH = { x: 1.1, up: 1.1, down: 0.25 };
const RAD = Math.PI / 180;

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const wobble = (t: number, z: number, w: number) => (t <= 0 ? 0 : Math.exp(-z * t) * Math.cos(w * t));

export function ScenePack({
  tier,
  open = false,
  paused = false,
  onOpened,
  className,
}: {
  tier: PackTier;
  open?: boolean;
  paused?: boolean;
  onOpened?: () => void;
  className?: string;
}) {
  const still = !!useReducedMotion() || paused;
  const frame = useRef<HTMLSpanElement>(null);
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const top = useRef<HTMLCanvasElement>(null);
  const art = useRef<HTMLSpanElement>(null);
  const latest = useRef({ open, onOpened });
  latest.current = { open, onOpened };

  useEffect(() => {
    if (still && open) latest.current.onOpened?.();
  }, [still, open]);

  useEffect(() => {
    const el = frame.current;
    const packEl = front.current;
    const under = back.current?.getContext('2d');
    const over = top.current?.getContext('2d');
    if (still || !el || !packEl || !under || !over) return;
    const particles = new PackParticles();
    let painter: PackPainter | null = null;
    let alive = true;
    let raf = 0;
    let clock = 0;
    let previous = 0;
    let openedAt = 0;
    let snapAt = 0;
    let grainAt = 0;
    let hopAt = 1.1 + Math.random();
    let rest = { x: 0, y: 0 };
    let size = { width: 1, height: 1, pack: 1 };

    const measure = () => {
      const pack = el.clientWidth;
      if (!pack) return;
      const width = pack * (1 + REACH.x * 2);
      const height = pack * PACK_RATIO * (1 + REACH.up + REACH.down);
      size = { width, height, pack };
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      for (const ctx of [under, over]) {
        ctx.canvas.width = Math.round(width * dpr);
        ctx.canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      painter?.resize(width, height);
    };

    const step = (now: number) => {
      if (!alive || !painter) return;
      raf = requestAnimationFrame(step);
      const dt = Math.min(0.05, previous ? Math.max(0, (now - previous) / 1000) : 0);
      previous = now;
      clock += dt;
      const { width, height, pack } = size;
      const unit = pack / 235;
      const tall = pack * PACK_RATIO;
      const pose: PackPose = {
        x: width / 2, y: tall * (REACH.up + 0.5), width: pack,
        tilt: 0.55 * Math.sin(clock * 1.1), rotate: 0, scaleX: 1, scaleY: 1, squeeze: 0, crumple: 0, alpha: 1,
      };
      const stand = (squash: number) => {
        pose.scaleY = 1 - squash;
        pose.scaleX = 1 + squash * 0.7;
        pose.y += (tall * squash) / 2;
      };
      let strip: StripPose | null = { tear: 0, flying: null };
      let line = 0;
      let beam = 0;

      if (latest.current.open && !openedAt) openedAt = clock;
      if (!openedAt) {
        const t = clock - hopAt;
        if (t > 1) hopAt = clock + 1.4 + Math.random() * 2.2;
        else if (t > 0) {
          const air = clamp((t - 0.14) / 0.34);
          stand(t < 0.14 ? 0.09 * Math.sin((t / 0.14) * Math.PI * 0.5) : air < 1 ? -0.05 * Math.sin(air * Math.PI) : 0.1 * wobble(t - 0.48, 9, 24));
          pose.y -= tall * 0.13 * Math.sin(air * Math.PI);
          pose.rotate = 4 * RAD * Math.sin(air * Math.PI * 2);
        }
      } else if (!snapAt) {
        const t = clock - openedAt;
        const k = clamp((t - LOAD) / TEAR);
        const tear = k * k * (3 - 2 * k);
        pose.tilt *= 1 - clamp(t / 0.15);
        stand(0.08 * Math.sin(clamp(t / LOAD) * Math.PI));
        pose.rotate = 3.5 * RAD * Math.sin(tear * Math.PI) + (t < LOAD ? Math.sin(t * 60) * 1.6 * RAD : 0);
        strip = { tear, flying: null };
        line = clamp(tear * 6);
        const tip = placePackPoint(pose, tear, PACK_TEAR);
        if (tear > 0 && Math.random() < dt * 40) particles.flakes(tip.x, tip.y, 1, tier, Math.max(0.6, unit));
        if (tear - grainAt > 0.16) {
          grainAt = tear;
          hapticTick();
          playPackTear(tear);
        }
        if (k >= 1) {
          snapAt = clock;
          rest = stripRest(pose, 1);
          particles.flakes(tip.x, tip.y, 10, tier, Math.max(0.6, unit));
          hapticImpact();
          playPackSnap();
          latest.current.onOpened?.();
        }
      }
      if (snapAt) {
        const t = clock - snapAt;
        stand(-0.09 * wobble(t, 6, 17));
        pose.rotate = -3 * RAD * Math.exp(-5 * t) * Math.sin(14 * t);
        pose.tilt *= clamp((t - 0.4) / 0.8);
        line = 1 - clamp(t / 0.35);
        beam = clamp(t / 0.25) * (0.75 + 0.2 * Math.sin(clock * 6));
        strip = t < 1 ? {
          tear: 1,
          flying: {
            x: rest.x + 260 * unit * t,
            y: rest.y - 350 * unit * t + 375 * unit * t * t,
            rotate: 200 * RAD * t,
            flip: Math.cos(9 * t),
            alpha: 1 - clamp((t - 0.7) / 0.3),
          },
        } : null;
      }

      under.clearRect(0, 0, width, height);
      over.clearRect(0, 0, width, height);
      const mouth = placePackPoint(pose, 0.5, PACK_TEAR);
      drawBeams(under, { x: mouth.x, y: mouth.y, width: pack, reach: 165 * unit, power: beam, tint: '#FFFFFF', time: clock });
      painter.paint({ pack: pose, strip, holo: { shine: pose.tilt, strength: PACK_TIERS[tier].holo } });
      if (line > 0) {
        const reach = snapAt ? 1 : (strip?.tear ?? 0);
        drawTear(over, Array.from({ length: 12 }, (_, i) => placePackPoint(pose, (reach * i) / 11, PACK_TEAR)), line, unit);
      }
      particles.step(over, dt);
      if (art.current && art.current.style.opacity !== '0') art.current.style.opacity = '0';
    };

    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    void loadPackImages(tier).then((images) => {
      if (!alive) return;
      painter = createPackPainter(packEl, images);
      measure();
      raf = requestAnimationFrame(step);
    }).catch(() => {
      if (alive && latest.current.open) latest.current.onOpened?.();
    });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      painter?.dispose();
    };
  }, [tier, still]);

  const reach = {
    left: `${-REACH.x * 100}%`,
    top: `${-REACH.up * 100}%`,
    width: `${(1 + REACH.x * 2) * 100}%`,
    height: `${(1 + REACH.up + REACH.down) * 100}%`,
  };
  return (
    <span ref={frame} aria-hidden className={cn('relative block shrink-0', className)} style={{ aspectRatio: '720 / 1065' }}>
      <span ref={art} className="absolute inset-0">
        <PackArt tier={tier} className="size-full" />
      </span>
      {!still && [back, front, top].map((ref, index) => (
        <canvas key={index} ref={ref} className="pointer-events-none absolute max-w-none" style={reach} />
      ))}
    </span>
  );
}
