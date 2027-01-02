'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useReducedMotion } from 'framer-motion';
import { PackArt } from '@/components/ui/packs/PackArt';
import { WinPrimary } from '@/components/ui/win/WinButtons';
import { WinTitle } from '@/components/ui/win/WinTitle';
import { throwWinConfetti } from '@/components/ui/win/winBurst';
import { playBoxPop, playBoxShake, playMilestone, playPackRise } from '@/lib/catchSounds';
import { hapticCelebrate, hapticImpact, hapticTick } from '@/lib/haptics';
import { warmPacks } from '@/lib/packs/packRenderer';
import type { PackTier } from '@/lib/packs/tiers';
import { Candy } from './Candy';
import { CandyJar, FALL_MS, landingTurn } from './CandyJar';
import { CandyStage } from './CandyStage';
import { createCandyBurst } from './candyBurst';
import { tossHeight } from './toss';
import { bigCandySize } from './winSize';
import styles from './Candy.module.css';

const LIFT_AT = 160;
const FLY_AT = 340;
const FLIGHT_MS = 900;
const HELD_AT = 460;
const HELD_MS = 380;
const FALLEN_AT = FALL_MS * 0.8;
const FULL_AT = 260;
const TAPS = 3;
const IDLE_TAP_MS = 4500;
const PACK_AT = 520;
const READY_AT = 1500;
const LID_MS = 240;
const THROW_AT = 90;

const SHAKES: Keyframe[][] = [7, 12, 18].map((turn) => [
  { transform: 'none' },
  { transform: `scale(1.06, 0.92) rotate(${-turn * 0.3}deg)`, offset: 0.12 },
  { transform: `translateY(-${turn}px) rotate(${turn}deg)`, offset: 0.3 },
  { transform: `rotate(${-turn}deg)`, offset: 0.48 },
  { transform: `translateY(-${turn * 0.4}px) rotate(${turn * 0.6}deg)`, offset: 0.66 },
  { transform: `rotate(${-turn * 0.3}deg)`, offset: 0.83 },
  { transform: 'none' },
]);

export function JarWin({ tier, need, colors, from, held = false, onOpen }: {
  tier: PackTier;
  need: number;
  colors?: readonly number[];
  from: DOMRect | null;
  held?: boolean;
  onOpen: (pack: DOMRect, hidePack: () => void) => void;
}) {
  const still = !!useReducedMotion();
  const [taps, setTaps] = useState(0);
  const [phase, setPhase] = useState<'fill' | 'full' | 'burst' | 'pack' | 'ready'>(still ? 'full' : 'fill');
  const [filled, setFilled] = useState(still);
  const [lidUp, setLidUp] = useState(false);
  const [opening, setOpening] = useState(false);
  const [gone, setGone] = useState(false);
  const pack = useRef<HTMLSpanElement | null>(null);
  const last = useRef<HTMLSpanElement | null>(null);
  const start = useRef({ from, held });
  const jar = useRef<HTMLButtonElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const burst = useRef<ReturnType<typeof createCandyBurst> | null>(null);

  useEffect(() => {
    warmPacks();
    if (canvas.current) burst.current = createCandyBurst(canvas.current);
    return () => burst.current?.stop();
  }, []);

  useLayoutEffect(() => {
    if (still) return;
    const timers: number[] = [];
    let flight: Animation | null = null;
    const later = (run: () => void, wait: number) => timers.push(window.setTimeout(run, wait));
    const land = () => {
      setFilled(true);
      later(() => {
        setLidUp(false);
        hapticImpact();
      }, FALLEN_AT);
      later(() => {
        setPhase('full');
        playMilestone();
        hapticCelebrate();
        const rect = jar.current?.getBoundingClientRect();
        if (rect) throwWinConfetti('legendary', rect);
      }, FALLEN_AT + FULL_AT);
    };
    const fly = () => {
      const node = last.current;
      const target = jar.current?.getBoundingClientRect();
      if (!node || !target?.width) return land();
      const { from: source, held: waiting } = start.current;
      const size = bigCandySize();
      const turn = landingTurn(need, need);
      const x0 = source ? source.left + source.width / 2 : window.innerWidth / 2;
      const y0 = source ? source.top + source.height / 2 : -size;
      const x1 = target.left + target.width / 2;
      const y1 = target.top + target.height * 0.04;
      const height = tossHeight(y0, y1, waiting ? y0 - size * 0.2 : Math.max(size * 0.7, target.top - size * 1.5));
      flight = node.animate(Array.from({ length: 17 }, (_, step) => {
        const t = step / 16;
        const scale = waiting ? 1 : t < 0.6 ? 0.5 + (t / 0.6) * 0.9 : 1.4 - ((t - 0.6) / 0.4) * 0.4;
        return {
          width: `${size}px`,
          height: `${size}px`,
          opacity: 1,
          transform: `translate(${x0 + (x1 - x0) * (1 - (1 - t) ** 2) - size / 2}px, ${height(t) - size / 2}px) scale(${scale}) rotate(${turn + (waiting ? 0 : (t - 1) * 380)}deg)`,
        };
      }), waiting ? { delay: HELD_AT, duration: HELD_MS, fill: 'both' } : { duration: FLIGHT_MS, fill: 'both' });
      flight.onfinish = () => {
        flushSync(land);
        requestAnimationFrame(() => flight?.cancel());
      };
    };
    later(() => setLidUp(true), LIFT_AT);
    if (start.current.held) fly();
    else later(fly, FLY_AT);
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      if (flight) flight.onfinish = null;
      flight?.cancel();
    };
  }, [still, need]);

  const mouth = () => {
    const rect = jar.current?.getBoundingClientRect();
    return rect
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.2, rect }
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
        setLidUp(true);
        window.setTimeout(() => setLidUp(false), LID_MS);
        window.setTimeout(() => burst.current?.throw(x, y, next * 4, 820), THROW_AT);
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
    const rise = window.setTimeout(() => {
      setPhase('pack');
      playPackRise();
    }, still ? 0 : PACK_AT);
    return () => window.clearTimeout(rise);
  }, [phase, still]);

  useEffect(() => {
    if (phase !== 'pack') return;
    const ready = window.setTimeout(() => {
      setPhase('ready');
    }, still ? 0 : READY_AT - PACK_AT);
    return () => window.clearTimeout(ready);
  }, [phase, still]);

  const leave = () => {
    if (phase !== 'ready') return tap();
    if (opening) return;
    setOpening(true);
    hapticTick();
    onOpen(pack.current?.getBoundingClientRect() ?? new DOMRect(), () => setGone(true));
  };
  const filling = phase === 'fill';
  const out = !filling && phase !== 'full';
  const lastColor = colors?.[need - 1] ?? need - 1;

  return (
    <CandyStage label="Your candy jar is full" onEscape={leave} data-phase={phase} data-opening={opening || undefined}>
      <div className={styles.column}>
        <WinTitle
          text={out && phase !== 'burst' ? 'You won a pack!' : 'Jar full!'}
          rarity="legendary"
          shown={!filling}
          className={styles.title}
        />
        <div className={styles.winScene}>
          <button
            ref={jar}
            type="button"
            onClick={tap}
            disabled={phase !== 'full'}
            aria-label={`Open the jar, tap ${TAPS - Math.min(taps, TAPS)} more`}
            className={styles.winJar}
            data-taps={taps}
          >
            <CandyJar have={out ? 0 : filled ? need : need - 1} need={need} colors={colors} open={lidUp} className={styles.heroJar} />
          </button>
          <span aria-hidden className={styles.winPack} data-gone={gone || undefined}>
            <span ref={pack} className="block">
              <PackArt tier={tier} lively={!opening} className={styles.winPackArt} />
            </span>
          </span>
        </div>
        <div className={styles.winFoot}>
          {phase === 'ready' ? (
            <div className={styles.winButton}>
              <WinPrimary look="gold" onClick={leave}>Open my pack</WinPrimary>
            </div>
          ) : phase === 'full' && (
            <p className={styles.tapHint}>{taps === 0 ? 'Tap the jar!' : taps === 1 ? 'Again!' : 'One more!'}</p>
          )}
        </div>
      </div>
      {filling && createPortal(
        <span ref={last} aria-hidden data-over className={styles.flyer}>
          <Candy index={lastColor} size="100%" />
        </span>,
        document.body,
      )}
      <canvas ref={canvas} aria-hidden className={styles.burst} />
    </CandyStage>
  );
}
