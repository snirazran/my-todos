'use client';

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { FireflyLight } from './FireflyLight';
import styles from './CompanionLure.module.css';

const SECONDS = 3.1;
const NIGHT_FROM = 0.3;

export function CompanionLure({ land, onNotice, onLand }: {
  land: (width: number, height: number) => { x: number; y: number };
  onNotice?: () => void;
  onLand: () => void;
}) {
  const x = useMotionValue(-200);
  const y = useMotionValue(-200);
  const progress = useMotionValue(0);
  const night = useTransform(progress, [NIGHT_FROM, 0.92], [0, 1]);
  const calls = useRef({ land, onNotice, onLand });
  useEffect(() => { calls.current = { land, onNotice, onLand }; });
  const flight = useRef<{ complete: () => void } | null>(null);

  useEffect(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const reach = Math.min(w, 520);
    const end = calls.current.land(w, h);
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const at = (across: number, down: number) => `${w / 2 + across * reach} ${down * h}`;
    path.setAttribute('d', `M${w + 90} ${h * 0.12}C${at(0.3, 0.08)} ${at(0.42, 0.34)} ${at(0.16, 0.33)}S${at(0.02, 0.14)} ${at(-0.12, 0.2)}S${at(-0.36, 0.16)} ${end.x} ${end.y}`);
    const length = path.getTotalLength();
    let noticed = false;
    const run = animate(progress, 1, {
      duration: SECONDS,
      ease: [0.35, 0.2, 0.35, 1],
      onUpdate: (t) => {
        const point = path.getPointAtLength(t * length);
        x.set(point.x);
        y.set(point.y);
        if (!noticed && t > 0.28) {
          noticed = true;
          calls.current.onNotice?.();
        }
      },
      onComplete: () => calls.current.onLand(),
    });
    flight.current = run;
    return () => run.stop();
  }, [progress, x, y]);

  return createPortal(
    <div aria-hidden className={styles.lure} onClick={() => flight.current?.complete()}>
      <motion.span className={styles.night} style={{ x, y, opacity: night }} />
      <motion.span className={styles.light} style={{ x, y }}><FireflyLight /></motion.span>
    </div>,
    document.body,
  );
}
