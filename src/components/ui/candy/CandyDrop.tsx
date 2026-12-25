'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { holdLid, holdPanel, useCandy, useJarCount } from '@/lib/bonus/candy';
import { playPop } from '@/lib/catchSounds';
import { hapticSuccess } from '@/lib/haptics';
import { Candy } from './Candy';
import { CandyJar, landingTurn } from './CandyJar';
import { JarMeter } from './JarMeter';
import { tossHeight } from './toss';
import styles from './Candy.module.css';

const SIZE = 62;
const PAD_CANDY = 42 / SIZE;
const HOME = { flight: 720, lid: 100, linger: 700 };
const PANEL = { flight: 860, lid: 380, linger: 1700 };
const SHUT_AFTER = 460;
const PANEL_OUT_MS = 240;
const FRAMES = 20;

type Spot = { left: number; top: number; width: number; height: number };

function homeJar() {
  const node = document.querySelector<HTMLElement>('[data-candy-jar]');
  const rect = node?.getBoundingClientRect();
  if (!node || !rect?.width || rect.top < 60 || rect.bottom > window.innerHeight - 90) return null;
  const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
  return top && (node.contains(top) || top.contains(node)) ? node : null;
}

function panelSpot(): Spot | null {
  const jar = document.querySelector<HTMLElement>('[data-candy-panel-jar]');
  const panel = jar?.closest<HTMLElement>('[data-candy-panel]');
  if (!jar || !panel) return null;
  return {
    left: panel.offsetLeft - panel.offsetWidth / 2 + panel.clientLeft + jar.offsetLeft,
    top: panel.offsetTop + panel.clientTop + jar.offsetTop,
    width: jar.offsetWidth,
    height: jar.offsetHeight,
  };
}

export function CandyPanel() {
  const wanted = useCandy((state) => state.panels > 0);
  const lidUp = useCandy((state) => state.lids > 0);
  const jar = useJarCount();
  const [shown, setShown] = useState(false);
  if (wanted && !shown) setShown(true);

  useEffect(() => {
    if (wanted || !shown) return;
    const timer = window.setTimeout(() => setShown(false), PANEL_OUT_MS);
    return () => window.clearTimeout(timer);
  }, [wanted, shown]);

  if (!shown) return null;
  return createPortal(
    <div role="status" data-candy-panel data-leaving={!wanted || undefined} className={styles.panel}>
      <span data-candy-panel-jar className="shrink-0">
        <CandyJar have={jar.have} need={jar.need} colors={jar.colors} open={lidUp} className="w-[72px]" />
      </span>
      <JarMeter {...jar} />
    </div>,
    document.body,
  );
}

export function CandyDrop({ index, from, held = false, onLand, onDone }: {
  index: number;
  from: Spot | null;
  held?: boolean;
  onLand: () => void;
  onDone: () => void;
}) {
  const [home] = useState(homeJar);
  const candy = useRef<HTMLSpanElement | null>(null);
  const carrier = useRef<HTMLSpanElement | null>(null);
  const jar = useJarCount();
  const act = useRef({ from, held, onLand, onDone, turn: landingTurn(jar.have + 1, jar.need) });
  act.current.onLand = onLand;
  act.current.onDone = onDone;

  useEffect(() => {
    const pace = home ? HOME : PANEL;
    const releasePanel = home ? null : holdPanel();
    const timers: number[] = [];
    let flight: Animation | null = null;
    let frame = 0;
    let releaseLid = () => {};
    let landed = false;
    const land = () => {
      if (landed) return;
      landed = true;
      act.current.onLand();
      playPop();
      hapticSuccess();
      timers.push(
        window.setTimeout(() => releaseLid(), SHUT_AFTER),
        window.setTimeout(() => act.current.onDone(), pace.linger),
      );
    };
    const fly = (tries = 0) => {
      const target = home?.getBoundingClientRect() ?? panelSpot();
      if (!target && tries < FRAMES) {
        frame = requestAnimationFrame(() => fly(tries + 1));
        return;
      }
      const node = candy.current;
      if (!node || !target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return land();
      const { from: source, held: big, turn } = act.current;
      const x0 = source ? source.left + source.width / 2 : window.innerWidth / 2;
      const y0 = source ? source.top + source.height / 2 : window.innerHeight * 0.6;
      const x1 = target.left + target.width / 2;
      const y1 = target.top + target.height * 0.04;
      const start = big && source ? source.width / SIZE : PAD_CANDY;
      const peak = Math.max(start, 1.3);
      const small = Math.max(0.35, (target.width * 0.342) / SIZE);
      const height = tossHeight(y0, y1, Math.max(SIZE * 0.6, Math.min(y0, y1) - 100));
      const spin = big ? 0 : 380;
      timers.push(window.setTimeout(() => { if (!landed) releaseLid = holdLid(); }, pace.lid));
      const frames = Array.from({ length: 17 }, (_, step) => {
        const t = step / 16;
        const scale = t < 0.35 ? start + (t / 0.35) * (peak - start) : peak - ((t - 0.35) / 0.65) * (peak - small);
        return {
          transform: `translate(${x0 + (x1 - x0) * (1 - (1 - t) ** 2) - SIZE / 2}px, ${height(t) - SIZE / 2}px) scale(${scale}) rotate(${turn + (t - 1) * spin}deg)`,
          opacity: 1,
        };
      });
      flight = node.animate(frames, { duration: pace.flight, fill: 'both' });
      const follow = () => {
        const rect = home?.getBoundingClientRect();
        if (landed || !rect?.width || !carrier.current) return;
        const share = Math.min(1, Number(flight?.currentTime ?? 0) / pace.flight);
        carrier.current.style.transform = `translate(${(rect.left - target.left) * share}px, ${(rect.top - target.top) * share}px)`;
        frame = requestAnimationFrame(follow);
      };
      follow();
      flight.onfinish = () => {
        flushSync(land);
        requestAnimationFrame(() => flight?.cancel());
      };
    };
    fly();
    return () => {
      cancelAnimationFrame(frame);
      if (flight) flight.onfinish = null;
      flight?.cancel();
      timers.forEach((timer) => window.clearTimeout(timer));
      if (!landed) {
        landed = true;
        act.current.onLand();
      }
      releaseLid();
      releasePanel?.();
    };
  }, [home]);

  return createPortal(
    <span ref={carrier} aria-hidden className={styles.carrier}>
      <span ref={candy} className={styles.flyer}>
        <Candy index={index} size={SIZE} />
      </span>
    </span>,
    document.body,
  );
}
