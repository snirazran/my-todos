'use client';

import { useLayoutEffect, useRef } from 'react';
import { EntryArt, type Box, type TradeEntry } from './tradeEntry';
import styles from './TradePond.module.css';

const SAMPLES = 18;

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

export function TradeFlight({
  entry,
  from,
  to,
  delay = 0,
  duration = 420,
  lift,
  spin = 0,
  onLand,
}: {
  entry: TradeEntry;
  from: Box;
  to: Box;
  delay?: number;
  duration?: number;
  lift?: number;
  spin?: number;
  onLand: () => void;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const landRef = useRef(onLand);
  landRef.current = onLand;

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const scale = to.width / from.width;
    const height = lift ?? Math.min(110, 34 + Math.hypot(dx, dy) * 0.16);
    const frames = Array.from({ length: SAMPLES + 1 }, (_, index) => {
      const t = index / SAMPLES;
      const along = easeInOut(t);
      const arc = 4 * t * (1 - t) * height;
      const size = 1 + (scale - 1) * along + 4 * t * (1 - t) * 0.12;
      return {
        transform: `translate(${dx * along}px, ${dy * along - arc}px) rotate(${spin * along}deg) scale(${size})`,
      };
    });
    const animation = node.animate(frames, { duration, delay, fill: 'both', easing: 'linear' });
    animation.onfinish = () => landRef.current();
    return () => {
      animation.onfinish = null;
      animation.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <span
      ref={ref}
      aria-hidden
      className={styles.flight}
      style={{ left: from.left, top: from.top, width: from.width, height: from.height }}
    >
      <EntryArt entry={entry} />
    </span>
  );
}
