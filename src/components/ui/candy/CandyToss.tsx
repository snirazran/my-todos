'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { endToss, landToss, liftToss, useCandy, useJarCount, type Toss } from '@/lib/bonus/candy';
import { Candy } from './Candy';
import { CandyDrop } from './CandyDrop';
import { landingTurn } from './CandyJar';
import { tossHeight } from './toss';
import { bigCandySize } from './winSize';
import styles from './Candy.module.css';

const RISE_MS = 520;
const WAIT_MS = 3500;
const BOB_MS = 900;

export function CandyToss({ toss }: { toss: Toss }) {
  const { need, have, waiting } = useJarCount();
  const ahead = useCandy(({ tosses }) => tosses.filter(({ id, landed }) => id < toss.id && !landed).length);
  const [last] = useState(() =>
    !waiting && !useCandy.getState().won && have + ahead + 1 === need && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [spot, setSpot] = useState<DOMRect | null>(null);
  const [size] = useState(bigCandySize);
  const node = useRef<HTMLSpanElement | null>(null);
  const { id, from, color, paid } = toss;
  const waits = last && !spot;

  useLayoutEffect(() => {
    const candy = node.current;
    if (!waits || !candy) return;
    const x0 = from ? from.left + from.width / 2 : window.innerWidth / 2;
    const y0 = from ? from.top + from.height / 2 : window.innerHeight * 0.6;
    const x1 = window.innerWidth / 2;
    const y1 = Math.max(size * 0.8, window.innerHeight * 0.2);
    const height = tossHeight(y0, y1, y1 - size * 0.25);
    const turn = landingTurn(need, need);
    const start = 42 / size;
    const at = (x: number, y: number, scale: number, angle: number) =>
      `translate(${x - size / 2}px, ${y - size / 2}px) scale(${scale}) rotate(${angle}deg)`;
    const rise = candy.animate(
      Array.from({ length: 17 }, (_, step) => {
        const t = step / 16;
        return {
          opacity: 1,
          transform: at(x0 + (x1 - x0) * (1 - (1 - t) ** 2), height(t), start + (1 - start) * t, turn + (t - 1) * 380),
        };
      }),
      { duration: RISE_MS, fill: 'both', easing: 'cubic-bezier(0.3, 0.5, 0.5, 1)' },
    );
    let bob: Animation | null = null;
    rise.onfinish = () => {
      bob = candy.animate(
        [y1, y1 - 7].map((y) => ({ opacity: 1, transform: at(x1, y, 1, turn) })),
        { duration: BOB_MS, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' },
      );
      liftToss(id);
    };
    return () => {
      rise.onfinish = null;
      rise.cancel();
      bob?.cancel();
    };
  }, [waits, from, id, need, size]);

  const refused = paid === 'yes' || paid === 'no';
  useLayoutEffect(() => {
    if (!waits || !toss.up || paid === 'won') return;
    const fall = () => {
      const rect = node.current?.getBoundingClientRect();
      if (!rect) return;
      setSpot(new DOMRect(rect.left + (rect.width - size) / 2, rect.top + (rect.height - size) / 2, size, size));
    };
    const timer = window.setTimeout(fall, refused ? 0 : WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [waits, toss.up, paid, refused, size]);

  if (!waits) {
    return (
      <CandyDrop index={color} from={spot ?? from} held={!!spot} onLand={() => landToss(id)} onDone={() => endToss(id)} />
    );
  }
  return createPortal(
    <span ref={node} aria-hidden data-candy-held={toss.taskId} className={styles.flyer} style={{ width: size, height: size }}>
      <Candy index={color} size="100%" />
    </span>,
    document.body,
  );
}
