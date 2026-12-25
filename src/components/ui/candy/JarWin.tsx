'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { PackArt } from '@/components/ui/packs/PackArt';
import { WinPrimary } from '@/components/ui/win/WinButtons';
import { WinTitle } from '@/components/ui/win/WinTitle';
import { throwWinConfetti } from '@/components/ui/win/winBurst';
import { playBoxPop, playBoxShake, playPackRise } from '@/lib/catchSounds';
import { hapticCelebrate, hapticImpact } from '@/lib/haptics';
import type { PackTier } from '@/lib/packs/tiers';
import { CandyJar } from './CandyJar';
import { CandyStage } from './CandyStage';
import { createCandyBurst } from './candyBurst';
import styles from './Candy.module.css';

const TAPS = 3;
const IDLE_TAP_MS = 4500;
const PACK_AT = 520;
const READY_AT = 1500;
const LEAVE_MS = 180;

const SHAKES: Keyframe[][] = [7, 12, 18].map((turn) => [
  { transform: 'none' },
  { transform: `scale(1.06, 0.92) rotate(${-turn * 0.3}deg)`, offset: 0.12 },
  { transform: `translateY(-${turn}px) rotate(${turn}deg)`, offset: 0.3 },
  { transform: `rotate(${-turn}deg)`, offset: 0.48 },
  { transform: `translateY(-${turn * 0.4}px) rotate(${turn * 0.6}deg)`, offset: 0.66 },
  { transform: `rotate(${-turn * 0.3}deg)`, offset: 0.83 },
  { transform: 'none' },
]);

export function JarWin({ tier, need, onDone }: { tier: PackTier; need: number; onDone: () => void }) {
  const still = !!useReducedMotion();
  const [taps, setTaps] = useState(0);
  const [phase, setPhase] = useState<'full' | 'burst' | 'pack' | 'ready'>('full');
  const [leaving, setLeaving] = useState(false);
  const jar = useRef<HTMLButtonElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const open = useRef<HTMLButtonElement | null>(null);
  const burst = useRef<ReturnType<typeof createCandyBurst> | null>(null);

  useEffect(() => {
    if (canvas.current) burst.current = createCandyBurst(canvas.current);
    return () => burst.current?.stop();
  }, []);

  const mouth = () => {
    const rect = jar.current?.getBoundingClientRect();
    return rect
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.24, rect }
      : { x: window.innerWidth / 2, y: window.innerHeight / 2, rect: new DOMRect(0, 0, window.innerWidth, 200) };
  };

  const tap = () => {
    if (phase !== 'full') return;
    const next = taps + 1;
    setTaps(next);
    const { x, y, rect } = mouth();
    if (next < TAPS) {
      playBoxShake();
      hapticImpact();
      if (!still) {
        jar.current?.animate(SHAKES[next - 1], { duration: 460, easing: 'ease-out' });
        burst.current?.throw(x, y, next * 4, 820);
      }
      return;
    }
    setPhase('burst');
    playBoxPop();
    hapticCelebrate();
    if (still) return;
    jar.current?.animate(SHAKES[2], { duration: 420, easing: 'ease-out' });
    burst.current?.throw(x, y, 64, 1650);
    throwWinConfetti('legendary', rect);
  };
  const tapRef = useRef(tap);
  tapRef.current = tap;

  useEffect(() => {
    if (phase !== 'full') return;
    const timer = window.setTimeout(() => tapRef.current(), IDLE_TAP_MS);
    return () => window.clearTimeout(timer);
  }, [phase, taps]);

  useEffect(() => {
    if (phase !== 'burst') return;
    const pack = window.setTimeout(() => {
      setPhase('pack');
      playPackRise();
    }, still ? 0 : PACK_AT);
    return () => window.clearTimeout(pack);
  }, [phase, still]);

  useEffect(() => {
    if (phase !== 'pack') return;
    const ready = window.setTimeout(() => {
      setPhase('ready');
      open.current?.focus({ preventScroll: true });
    }, still ? 0 : READY_AT - PACK_AT);
    return () => window.clearTimeout(ready);
  }, [phase, still]);

  const leave = () => {
    if (phase !== 'ready') return tap();
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(onDone, LEAVE_MS);
  };
  const out = phase !== 'full';

  return (
    <CandyStage label="Your candy jar is full" leaving={leaving} onEscape={leave} data-phase={phase}>
      <div className={styles.column}>
        <WinTitle
          text={phase === 'full' || phase === 'burst' ? 'Jar full!' : 'You won a pack!'}
          rarity="legendary"
          shown
          className={styles.title}
        />
        <div className={styles.winScene}>
          <button
            ref={jar}
            type="button"
            onClick={tap}
            disabled={out}
            aria-label={`Open the jar, tap ${TAPS - Math.min(taps, TAPS)} more`}
            className={styles.winJar}
            data-taps={taps}
          >
            <CandyJar have={out ? 0 : need} need={need} pour={false} className={styles.heroJar} />
          </button>
          <span aria-hidden className={styles.winPack}>
            <PackArt tier={tier} lively className={styles.winPackArt} />
          </span>
        </div>
        <div className={styles.winFoot}>
          {phase === 'ready' ? (
            <div className={styles.winButton}>
              <WinPrimary ref={open} look="gold" onClick={leave}>Open my pack</WinPrimary>
            </div>
          ) : !out && (
            <p className={styles.tapHint}>{taps === 0 ? 'Tap the jar!' : taps === 1 ? 'Again!' : 'One more!'}</p>
          )}
        </div>
      </div>
      <canvas ref={canvas} aria-hidden className={styles.burst} />
    </CandyStage>
  );
}
