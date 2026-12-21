'use client';

import { useEffect, useState } from 'react';

export function useHideOnScroll(threshold = 12): boolean {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const scroller = document.getElementById('main-scroll');
    // Clamp overscroll so a bounce at the bottom doesn't bring the button back.
    const readY = () => {
      const el = scroller ?? document.documentElement;
      return Math.max(0, Math.min(el.scrollTop, el.scrollHeight - el.clientHeight));
    };
    const target: HTMLElement | Window = scroller ?? window;
    let lastY = readY();
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const y = readY();
        const delta = y - lastY;
        if (y <= 4) {
          setHidden(false);
          lastY = y;
        } else if (Math.abs(delta) >= threshold) {
          setHidden(delta > 0);
          lastY = y;
        }
      });
    };
    target.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      target.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [threshold]);

  return hidden;
}
