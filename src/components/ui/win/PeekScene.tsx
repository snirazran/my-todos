'use client';

import { useEffect, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { AnimatePresence, motion, type Variants } from 'framer-motion';
import type { Rarity } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import { SunRays } from './SunRays';
import { WinTitle } from './WinTitle';
import { WIN_LOOK, winVars } from './winLooks';
import styles from './PrizePeek.module.css';

const TURN_MS = 46_000;
const WAVE_AT_MS = 1900;
const RAYS_FADE: [number, number] = [0.05, 0.62];

const SWAP: Variants = {
  out: { opacity: 0 },
  in: { opacity: 1, transition: { duration: 0.22, ease: 'easeOut' } },
  gone: (cover: boolean) => cover
    ? { opacity: 0, transition: { delay: 0.22, duration: 0.02 } }
    : { opacity: 0, transition: { duration: 0.15, ease: 'easeIn' } },
};

export function Swap({ id, cover = false, className, children }: { id: string; cover?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={cn(styles.swap, className)}>
      <AnimatePresence initial={false} custom={cover}>
        <motion.div key={id} custom={cover} variants={SWAP} initial="out" animate="in" exit="gone" className={styles.swapItem}>
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Wash({ look, on, top, onCovered }: { look: Rarity; on: boolean; top: boolean; onCovered: () => void }) {
  const [phase] = useState(() => -(performance.now() % TURN_MS));
  return (
    <div className={styles.wash} style={winVars(look)} data-top={top || undefined} onAnimationEnd={(event) => { if (event.target === event.currentTarget) onCovered(); }}>
      <span className={styles.raysTurn} data-on={on || undefined} style={{ animationDelay: `${phase}ms` } as CSSProperties}>
        <SunRays color={WIN_LOOK[look].main} beams={16} width={9} fade={RAYS_FADE} className={styles.rays} />
      </span>
    </div>
  );
}

export function PeekSky({ look, on }: { look: Rarity; on: boolean }) {
  const [washes, setWashes] = useState([{ id: 0, look }]);
  const last = washes[washes.length - 1];
  const fading = washes.length > 1;
  if (!fading && last.look !== look) setWashes([last, { id: last.id + 1, look }]);
  useEffect(() => {
    if (!fading) return;
    const timer = window.setTimeout(() => setWashes((now) => now.slice(-1)), 700);
    return () => window.clearTimeout(timer);
  }, [fading, last.id]);
  return (
    <>
      {washes.map(({ id, look: tone }) => (
        <Wash key={id} look={tone} on={on} top={id > 0} onCovered={() => setWashes((now) => now.filter((wash) => wash.id >= id))} />
      ))}
      <span aria-hidden className={styles.motes} data-on={on || undefined}>
        {Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}
      </span>
    </>
  );
}

export function PeekTitle({ calm, wave, ...props }: {
  calm: boolean;
  wave: RefObject<number | null>;
  text: string;
  rarity: Rarity;
  shown: boolean;
  lifted: boolean;
  lift: number;
}) {
  const [quiet] = useState(calm);
  const [offset] = useState(() => (calm && wave.current !== null ? wave.current - performance.now() : undefined));
  const { shown } = props;
  useEffect(() => {
    if (shown && !quiet) wave.current = performance.now() + WAVE_AT_MS;
  }, [shown, quiet, wave]);
  return <WinTitle {...props} calm={quiet} wave={offset} className={styles.title} />;
}
