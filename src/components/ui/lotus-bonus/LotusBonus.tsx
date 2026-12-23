'use client';

import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import Fly from '@/components/ui/fly';
import { PlusBonusTag } from '@/components/ui/plus/PlusBonusTag';
import { RotatingRays } from '@/components/ui/gift-box/RotatingRays';
import { hapticCelebrate, hapticHeavy, hapticImpact, hapticTick } from '@/lib/haptics';
import {
  playBoxPop,
  playBoxShake,
  playCelebrate,
  playComboChime,
  playFlyLand,
} from '@/lib/catchSounds';
import { STAGE_BACKDROP, STAGE_WINDOW } from '@/components/ui/stageWindow';
import { cn } from '@/lib/utils';
import { LotusFlower } from './LotusFlower';
import { fliesShown, flySlots, type LotusStep, type LotusTone } from './ladder';
import styles from './LotusBonus.module.css';

type Phase = 'waiting' | 'burst' | 'listening' | 'bloom' | 'leaving';

const BURST_MS = 760;
const LISTEN_MS = 1000;
const FLY_GAP_MS = 85;
const FLY_SETTLE_MS = 420;
const DOUBLE_DELAY_MS = 850;
const PETALS_DELAY_MS = 140;
const COLLECT_DELAY_MS = 500;

const OPENNESS: Record<Phase, number> = {
  waiting: 0,
  burst: 0.4,
  listening: 0,
  bloom: 1,
  leaving: 1,
};

const PETAL_COLORS: Record<LotusTone, string[]> = {
  pink: ['#ff6f9b', '#ff94b4', '#ffb3c9'],
  violet: ['#8f74f2', '#a58bff', '#ff94b4'],
  gold: ['#f59f14', '#ffb92e', '#ff8aac'],
};

const PRAISE: Record<LotusTone, string> = {
  pink: 'All yours!',
  violet: 'Lucky bloom!',
  gold: 'Golden bloom!',
};

const PETAL_COUNT: Record<LotusTone, number> = { pink: 22, violet: 44, gold: 80 };

let petalShape: confetti.Shape | null = null;

function throwPetals(tone: LotusTone, from: DOMRect) {
  petalShape ??= confetti.shapeFromPath({ path: 'M0 10C-7 6-7-4 0-10C7-4 7 6 0 10Z' });
  void confetti({
    particleCount: PETAL_COUNT[tone],
    spread: tone === 'gold' ? 120 : 95,
    startVelocity: tone === 'gold' ? 40 : 30,
    gravity: 0.55,
    decay: 0.92,
    ticks: 220,
    scalar: 1.5,
    shapes: [petalShape],
    colors: PETAL_COLORS[tone],
    zIndex: 10020,
    disableForReducedMotion: true,
    origin: {
      x: (from.left + from.width / 2) / window.innerWidth,
      y: (from.top + from.height / 2) / window.innerHeight,
    },
  });
}

const WATER = 'M-150 2C-180-18-122-34-62-30Q4-46 66-32C130-38 180-20 154 0C190 14 178 42 140 50C132 76 62 88-4 82C-64 92-134 80-142 56C-186 50-186 18-150 2Z';

function PondWater() {
  const clip = useId();
  return (
    <g strokeLinecap="round" fill="none">
      <clipPath id={clip}>
        <path d={WATER} />
      </clipPath>
      <path d={WATER} className={styles.water} />
      <g clipPath={`url(#${clip})`}>
        <ellipse cy="42" rx="148" ry="32" className={styles.shade} />
        <g className={styles.rings}>
          <ellipse cy="26" rx="140" ry="34" />
          <ellipse cy="26" rx="140" ry="34" />
        </g>
      </g>
      <path className={styles.wave} d="M-164 18h20M136-14h14M-88 74h34M-42 76h4M66 74h24" />
    </g>
  );
}

function Swarm({ count }: { count: number }) {
  const slots = flySlots(count);
  const known = useRef(0);
  const first = known.current;
  useEffect(() => {
    known.current = count;
  }, [count]);
  const size = count > 5 ? 66 : 82;
  const births = useRef<number[]>([]);
  return slots.map((slot, index) => {
    births.current[index] ??= Math.max(0, index - first) * FLY_GAP_MS;
    return (
      <span
        key={index}
        className={styles.flyX}
        style={{ '--wait': `${births.current[index]}ms`, transform: `translateX(${slot.x}px)` } as CSSProperties}
      >
        <span className={styles.flyY} style={{ transform: `translateY(${slot.y}px)` }}>
          <span className={styles.flyBody}>
            <span className={styles.hover} style={{ animationDelay: `${index * -430}ms` }}>
              <Fly size={size} oversample={2} interactive={false} alwaysPlay ignoreIdlePause />
            </span>
          </span>
        </span>
      </span>
    );
  });
}

export function LotusBonus({
  steps,
  total,
  onCollect,
}: {
  steps: LotusStep[];
  total: number;
  onCollect: (flies: DOMRect[]) => void;
}) {
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('waiting');
  const [stage, setStage] = useState(0);
  const [amount, setAmount] = useState(0);
  const [collectable, setCollectable] = useState(false);
  const swarmRef = useRef<HTMLDivElement | null>(null);
  const heartRef = useRef<HTMLSpanElement | null>(null);
  const timers = useRef<number[]>([]);
  const step = steps[stage];
  const base = steps[steps.length - 1].amount;
  const doubled = total > base;

  const later = useCallback((run: () => void, delay: number) => {
    timers.current.push(window.setTimeout(run, delay));
  }, []);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const land = useCallback(
    (from: number, to: number) => {
      const before = fliesShown(from, steps);
      const fresh = fliesShown(to, steps) - before;
      for (let index = 0; index < fresh; index += 1) {
        later(() => {
          playFlyLand(before + index);
          hapticTick();
        }, FLY_SETTLE_MS + index * FLY_GAP_MS);
      }
    },
    [later, steps],
  );

  const bloom = useCallback(
    (tone: LotusTone) => {
      setPhase('bloom');
      hapticCelebrate();
      playCelebrate();
      later(() => {
        const heart = heartRef.current?.getBoundingClientRect();
        if (heart) throwPetals(tone, heart);
      }, PETALS_DELAY_MS);
      later(() => setCollectable(true), COLLECT_DELAY_MS + (doubled ? DOUBLE_DELAY_MS : 0));
      if (!doubled) return;
      later(() => {
        setAmount(total);
        playBoxPop();
        hapticHeavy();
        land(base, total);
      }, DOUBLE_DELAY_MS);
    },
    [base, doubled, land, later, total],
  );

  const tap = () => {
    if (phase !== 'waiting') return;
    if (reduceMotion) {
      setStage(steps.length - 1);
      setAmount(base);
      bloom(steps[steps.length - 1].tone);
      return;
    }
    const last = stage === steps.length - 1;
    setPhase('burst');
    setAmount(step.amount);
    hapticImpact();
    playBoxPop();
    land(amount, step.amount);
    const landed = Math.max(
      BURST_MS,
      FLY_SETTLE_MS + (fliesShown(step.amount, steps) - fliesShown(amount, steps)) * FLY_GAP_MS + 120,
    );
    later(() => {
      setPhase('listening');
      playBoxShake();
      for (let beat = 1; beat < 6; beat += 1) later(hapticTick, beat * 150);
    }, landed);
    later(() => {
      if (last) {
        bloom(step.tone);
        return;
      }
      setStage(stage + 1);
      setPhase('waiting');
      hapticHeavy();
      playComboChime(stage + 1);
    }, landed + LISTEN_MS);
  };

  const collect = () => {
    const swarm = swarmRef.current;
    const stage = swarm?.parentElement;
    const zoom = stage ? stage.getBoundingClientRect().width / stage.offsetWidth : 1;
    const flies = Array.from(swarm?.querySelectorAll('canvas') ?? [], (fly) => {
      const rect = fly.getBoundingClientRect();
      const size = fly.offsetWidth * zoom;
      return new DOMRect(
        rect.left + (rect.width - size) / 2,
        rect.top + (rect.height - size) / 2,
        size,
        size,
      );
    });
    setPhase('leaving');
    onCollect(flies);
  };

  const done = phase === 'bloom' || phase === 'leaving';
  const title = done
    ? PRAISE[step.tone]
    : phase === 'listening'
      ? 'Is there more?'
      : stage > 0 && phase === 'waiting'
        ? "There's more!"
        : phase === 'waiting'
          ? 'Something is buzzing…'
          : '';
  const hint = phase === 'waiting' ? (stage > 0 ? 'Tap again' : 'Tap the lotus') : '';
  const count = fliesShown(amount, steps);

  return (
    <motion.div
      className={cn('sheet-backdrop-in fixed inset-0 z-[9999]', STAGE_BACKDROP)}
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Daily bonus"
        className={cn(styles.overlay, STAGE_WINDOW, 'framed:h-[min(46rem,calc(100dvh-2rem))]')}
        data-phase={phase}
        data-tone={step.tone}
        data-more={stage > 0}
        data-empty={amount === 0}
        onClick={tap}
      >
        <div className={styles.content}>
          <header className={styles.header}>
            <p key={title} className={cn('roll-rise-in', styles.title)}>
              {title || ' '}
            </p>
            <p className={styles.count} aria-live="polite">
              {amount > 0 && (
                <>
                  <span key={amount} className={styles.number}>
                    {amount}
                  </span>
                  <span className={styles.unit}>{amount === 1 ? 'fly' : 'flies'}</span>
                </>
              )}
            </p>
            <div className={styles.plus}>
              {doubled && done && amount === total && (
                <span className="roll-pop-in">
                  <PlusBonusTag>×2</PlusBonusTag>
                </span>
              )}
            </div>
          </header>

          <div className={styles.stage}>
            <span className={styles.disc} />
            <div className={cn(styles.rays, done && styles.raysOn)}>
              <RotatingRays colorClass={styles.rayTint} masked={false} size="170vmax" />
            </div>
            <button type="button" aria-label="Open the lotus" disabled={phase !== 'waiting'} className={styles.flower}>
              <svg viewBox="-170 -190 340 260" aria-hidden className={styles.art}>
                <PondWater />
                <g className={styles.pad} strokeLinecap="round" strokeLinejoin="round">
                  <path
                    className={styles.padEdge}
                    d="M-134 22V32C-134 58-60 70 22 69L46 52L70 64C112 57 134 46 134 32V22Z"
                  />
                  <path
                    className={styles.padTop}
                    d="M26 58C-72 62-134 46-134 22C-134-14 134-14 134 22C134 38 110 49 72 54L42 38Z"
                  />
                  <path className={styles.padVein} d="M0 20L-92 34M0 20L-46 48M0 20L94 32M0 20L-98 12M0 20L96 10" />
                  <path className={styles.padShine} d="M-116 15q8-10 34-15M104 6l10 5" />
                  <ellipse cx="0" cy="20" rx="66" ry="15" className={styles.padShade} />
                </g>
                <g transform="translate(0 18)">
                  <g className={styles.body}>
                    <LotusFlower open={OPENNESS[phase]} />
                  </g>
                </g>
              </svg>
            </button>
            <span ref={heartRef} className={styles.core} />
            <svg viewBox="-130 -90 260 100" aria-hidden className={styles.pops}>
              {[-68, -34, 0, 34, 68].map((angle) => (
                <path key={angle} d="M0-58V-78" transform={`rotate(${angle})`} />
              ))}
            </svg>
            <div ref={swarmRef} className={styles.swarm} aria-hidden>
              {phase !== 'leaving' && <Swarm count={count} />}
            </div>
          </div>

          <footer className={styles.footer}>
            {collectable ? (
              <button
                type="button"
                disabled={phase === 'leaving'}
                onClick={(event) => {
                  event.stopPropagation();
                  collect();
                }}
                className={cn('roll-rise-in', styles.collect)}
              >
                Collect
              </button>
            ) : (
              hint && (
                <p key={`${hint}-${stage}`} className={styles.hint}>
                  {hint}
                </p>
              )
            )}
          </footer>
        </div>
      </div>
    </motion.div>
  );
}
