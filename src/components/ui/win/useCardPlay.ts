'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { usePackTilt } from '@/hooks/usePackTilt';

const LEAN = 15;
const NOD = 11;
const SWAY = 5;
const PHONE = 0.8;
const TOUCH_SPRING = { pull: 130, drag: 15 };
const PHONE_SPRING = { pull: 420, drag: 38 };
const REST = 'perspective(900px) rotateY(0deg) rotateX(0deg)';

export function useCardPlay(card: RefObject<HTMLElement | null>, active: boolean) {
  const sway = usePackTilt(card, active);
  const finger = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const node = card.current;
    if (!active || !node) return;
    const foils = Array.from(node.querySelectorAll<HTMLElement>('[data-foil]'));
    const now = { x: 0, y: 0, vx: 0, vy: 0 };
    let frame = 0;
    let last = performance.now();
    const started = last;

    const aim = (event: PointerEvent) => {
      const rect = node.getBoundingClientRect();
      finger.current = {
        x: Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1)),
        y: Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1)),
      };
    };
    const free = () => {
      finger.current = null;
    };
    const follow = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' || finger.current) aim(event);
    };

    const paint = (at: number) => {
      frame = requestAnimationFrame(paint);
      const step = Math.min(0.032, (at - last) / 1000);
      last = at;
      const touch = finger.current;
      const ease = Math.min(1, (at - started) / 700);
      const held = sway.current(at / 1000);
      const reach = (held.phone ? PHONE : SWAY / LEAN) * ease;
      const goalX = touch ? touch.x : held.x * reach;
      const goalY = touch ? touch.y : held.y * reach;
      const { pull, drag } = held.phone && !touch ? PHONE_SPRING : TOUCH_SPRING;
      now.vx += ((goalX - now.x) * pull - now.vx * drag) * step;
      now.vy += ((goalY - now.y) * pull - now.vy * drag) * step;
      now.x += now.vx * step;
      now.y += now.vy * step;
      node.style.transform = `perspective(900px) rotateY(${(now.x * LEAN).toFixed(2)}deg) rotateX(${(-now.y * NOD).toFixed(2)}deg)`;
      for (const foil of foils) {
        const depth = Number(foil.dataset.foil);
        foil.style.transform = `translate3d(${(now.x * depth).toFixed(2)}%, ${(now.y * depth * 0.5).toFixed(2)}%, 0)`;
      }
    };
    frame = requestAnimationFrame(paint);
    node.addEventListener('pointerdown', aim);
    node.addEventListener('pointermove', follow);
    node.addEventListener('pointerleave', free);
    window.addEventListener('pointerup', free);
    window.addEventListener('pointercancel', free);
    return () => {
      cancelAnimationFrame(frame);
      node.removeEventListener('pointerdown', aim);
      node.removeEventListener('pointermove', follow);
      node.removeEventListener('pointerleave', free);
      window.removeEventListener('pointerup', free);
      window.removeEventListener('pointercancel', free);
      const { transform } = node.style;
      node.style.transform = '';
      if (transform && node.isConnected) node.animate([{ transform }, { transform: REST }], { duration: 180, easing: 'ease-out' });
    };
  }, [active, card, sway]);
}
