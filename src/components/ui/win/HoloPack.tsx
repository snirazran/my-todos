'use client';

import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { usePackTilt } from '@/hooks/usePackTilt';
import { createHoloPainter, loadPackImages, type PackPainter } from '@/lib/packs/packRenderer';
import { packLargeSrc, PACK_REST, type PackTier } from '@/lib/packs/tiers';
import styles from './HoloPack.module.css';

const WIDE = 1.3;
const TALL = 1.16;
const SWAY = 0.62;
const REACH = 0.85;

export function HoloPack({ tier, live }: { tier: PackTier; live: boolean }) {
  const still = !!useReducedMotion();
  const box = useRef<HTMLDivElement | null>(null);
  const playing = live && !still;
  const wanted = useRef(playing);
  const wake = useRef<(() => void) | null>(null);
  const sway = usePackTilt(box, playing);

  useEffect(() => {
    wanted.current = playing;
    if (playing) wake.current?.();
  }, [playing]);

  useEffect(() => {
    const node = box.current;
    if (!node || still) return;
    const screen = document.createElement('canvas');
    screen.className = styles.holo;
    screen.setAttribute('aria-hidden', 'true');
    node.append(screen);
    const rest = PACK_REST[tier];
    let painter: PackPainter | null = null;
    let asked = false;
    let alive = true;
    let frame = 0;
    let last = 0;
    let started = 0;
    let finger: number | null = null;
    let lean = 0;
    let speed = 0;
    let nod = 0;

    const draw = () => {
      const width = node.offsetWidth;
      const height = node.offsetHeight;
      painter?.paint({
        pack: {
          x: (width * WIDE) / 2, y: (height * TALL) / 2, width, tilt: lean, rotate: 0,
          scaleX: 1, scaleY: 1, squeeze: 0, crumple: 0, alpha: 1,
        },
        strip: { tear: 0, flying: null },
        holo: { shine: rest.shine + lean * 1.1 + nod * 0.5, strength: rest.strength, glare: rest.glare + 0.5 * Math.min(1, Math.abs(lean) * 1.3) },
      });
    };
    const paint = (at: number) => {
      const step = Math.min(0.032, last ? (at - last) / 1000 : 0);
      last = at;
      const ease = Math.min(1, (at - started) / 700);
      const held = sway.current(at / 1000);
      const goal = !wanted.current ? 0 : finger ?? held.x * SWAY * ease;
      const byPhone = wanted.current && finger === null && held.phone;
      speed += ((goal - lean) * (byPhone ? 420 : 130) - speed * (byPhone ? 38 : 16)) * step;
      nod += ((byPhone ? held.y * SWAY * ease : 0) - nod) * (1 - Math.exp(-step * 12));
      lean += speed * step;
      const over = !wanted.current && Math.abs(lean) < 0.004 && Math.abs(speed) < 0.05;
      if (over) {
        lean = 0;
        speed = 0;
        nod = 0;
      }
      draw();
      frame = over ? 0 : requestAnimationFrame(paint);
    };
    const run = () => {
      if (frame || !painter) return;
      last = 0;
      started = performance.now();
      frame = requestAnimationFrame(paint);
    };
    const start = async () => {
      if (painter || asked) {
        run();
        return;
      }
      asked = true;
      const art = await loadPackImages(tier).catch(() => null);
      if (!alive || !art) return;
      painter = createHoloPainter(screen, art);
      if (!painter) return;
      painter.resize(node.offsetWidth * WIDE, node.offsetHeight * TALL);
      draw();
      screen.style.opacity = '1';
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (alive && painter) node.dataset.drawn = '';
      }));
      run();
    };
    wake.current = () => void start();
    if (wanted.current) void start();

    const aim = (event: PointerEvent) => {
      const rect = node.getBoundingClientRect();
      finger = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1)) * REACH;
    };
    const follow = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' || finger !== null) aim(event);
    };
    const free = () => {
      finger = null;
    };
    const lost = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      painter = null;
      screen.style.opacity = '0';
      delete node.dataset.drawn;
    };
    const resized = new ResizeObserver(() => {
      if (!painter) return;
      painter.resize(node.offsetWidth * WIDE, node.offsetHeight * TALL);
      draw();
    });
    resized.observe(node);
    screen.addEventListener('webglcontextlost', lost);
    node.addEventListener('pointerdown', aim);
    node.addEventListener('pointermove', follow);
    node.addEventListener('pointerleave', free);
    window.addEventListener('pointerup', free);
    window.addEventListener('pointercancel', free);
    return () => {
      alive = false;
      wake.current = null;
      cancelAnimationFrame(frame);
      resized.disconnect();
      screen.removeEventListener('webglcontextlost', lost);
      node.removeEventListener('pointerdown', aim);
      node.removeEventListener('pointermove', follow);
      node.removeEventListener('pointerleave', free);
      window.removeEventListener('pointerup', free);
      window.removeEventListener('pointercancel', free);
      painter?.dispose();
      screen.width = 0;
      screen.height = 0;
      screen.remove();
      delete node.dataset.drawn;
    };
  }, [tier, still, sway]);

  return (
    <div ref={box} className={styles.box}>
      <span aria-hidden className={styles.shade} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={packLargeSrc(tier)} alt="" draggable={false} className={styles.flat} />
    </div>
  );
}
