'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { landCandy, liftLid, useCandy, useJarCount } from '@/lib/bonus/candy';
import { playPop } from '@/lib/catchSounds';
import { hapticSuccess } from '@/lib/haptics';
import { Candy } from './Candy';
import { CandyJar, landingTurn } from './CandyJar';
import { JarMeter } from './JarMeter';
import { tossHeight } from './toss';
import styles from './Candy.module.css';

const SIZE = 62;
const FLIGHT_MS = 720;
const PANEL_WAIT_MS = 320;
const LINGER_MS = 1700;
const HOME_LINGER_MS = 700;
const LID_AT = 100;
const SHUT_AFTER = 460;

function homeJar() {
  const node = document.querySelector<HTMLElement>('[data-candy-jar]');
  const rect = node?.getBoundingClientRect();
  if (!node || !rect?.width || rect.top < 60 || rect.bottom > window.innerHeight - 90) return null;
  const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
  return top && (node.contains(top) || top.contains(node)) ? node : null;
}

export function CandyDrop({ index, from, onDone }: { index: number; from: DOMRect | null; onDone: () => void }) {
  const [home] = useState(homeJar);
  const panelJar = useRef<HTMLSpanElement | null>(null);
  const candy = useRef<HTMLSpanElement | null>(null);
  const lidUp = useCandy((state) => state.lidUp);
  const jar = useJarCount();
  const act = useRef({ from, onDone, turn: landingTurn(jar.have + 1, jar.need) });
  act.current.onDone = onDone;

  useEffect(() => {
    let flight: Animation | null = null;
    let done = false;
    const timers: number[] = [];
    const land = () => {
      if (done) return;
      done = true;
      landCandy();
      playPop();
      hapticSuccess();
      timers.push(window.setTimeout(() => liftLid(false), SHUT_AFTER));
    };
    const fly = () => {
      const node = candy.current;
      const target = (home ?? panelJar.current)?.getBoundingClientRect();
      if (!node || !target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return land();
      const source = act.current.from;
      const x0 = source ? source.left + source.width / 2 : window.innerWidth / 2;
      const y0 = source ? source.top + source.height / 2 : window.innerHeight * 0.6;
      const x1 = target.left + target.width / 2;
      const y1 = target.top + target.height * 0.04;
      const height = tossHeight(y0, y1, Math.max(SIZE * 0.6, Math.min(y0, y1) - 100));
      const small = Math.max(0.35, (target.width * 0.342) / SIZE);
      timers.push(window.setTimeout(() => liftLid(true), LID_AT));
      const frames = Array.from({ length: 13 }, (_, step) => {
        const t = step / 12;
        const scale = t < 0.35 ? 0.6 + (t / 0.35) * 0.7 : 1.3 - ((t - 0.35) / 0.65) * (1.3 - small);
        return {
          transform: `translate(${x0 + (x1 - x0) * (1 - (1 - t) ** 2) - SIZE / 2}px, ${height(t) - SIZE / 2}px) scale(${scale}) rotate(${act.current.turn + (t - 1) * 380}deg)`,
          opacity: 1,
        };
      });
      flight = node.animate(frames, { duration: FLIGHT_MS, fill: 'both' });
      flight.onfinish = () => {
        flushSync(land);
        requestAnimationFrame(() => flight?.cancel());
      };
    };
    const wait = home ? 0 : PANEL_WAIT_MS;
    timers.push(
      window.setTimeout(fly, wait),
      window.setTimeout(() => {
        land();
        act.current.onDone();
      }, wait + FLIGHT_MS + (home ? HOME_LINGER_MS : LINGER_MS)),
    );
    return () => {
      flight?.cancel();
      land();
      timers.forEach((timer) => window.clearTimeout(timer));
      liftLid(false);
    };
  }, [home]);

  return createPortal(
    <>
      {!home && (
        <div role="status" className={styles.panel}>
          <span ref={panelJar} className="shrink-0">
            <CandyJar have={jar.have} need={jar.need} colors={jar.colors} open={lidUp} className="w-[72px]" />
          </span>
          <JarMeter {...jar} />
        </div>
      )}
      <span ref={candy} aria-hidden className={styles.flyer}>
        <Candy index={index} size={SIZE} />
      </span>
    </>,
    document.body,
  );
}
