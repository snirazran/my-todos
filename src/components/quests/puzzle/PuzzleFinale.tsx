import { useEffect, useMemo, type ReactNode } from 'react';
import confetti from 'canvas-confetti';
import { useReducedMotion } from 'framer-motion';
import Frog from '@/components/ui/frog';
import { FurnitureArt } from '@/components/room/FurnitureArt';
import { FlyMark } from '@/components/ui/FlyAmount';
import { PackArt } from '@/components/ui/packs/PackArt';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { packTierForColor } from '@/lib/packs/tiers';
import { hapticSuccess } from '@/lib/haptics';
import { playSuccess } from '@/lib/catchSounds';
import { prizeName, puzzleLook, type PuzzlePrizeView } from '@/lib/quests/puzzleEvent';
import { FrogStill } from './GalaSky';
import { usePuzzleEvent } from './PuzzleEventContext';
import styles from './Puzzle.module.css';

function PrizeArt({ prize, small }: { prize: PuzzlePrizeView; small: boolean }) {
  if (prize.kind === 'flies') return <FlyMark size={small ? 30 : 44} />;
  if (prize.kind === 'furniture') return <FurnitureArt item={prize} />;
  if (prize.slot === 'container') return <PackArt tier={packTierForColor(prize.riveIndex)} style={{ width: '58%' }} />;
  return <ItemArt item={prize} />;
}

export function PuzzleFinale({ title, children }: { title: string; children: ReactNode }) {
  const reduced = useReducedMotion();
  const { prizes, title: event } = usePuzzleEvent();
  const many = prizes.length > 3;
  const look = useMemo(() => puzzleLook(prizes), [prizes]);

  useEffect(() => {
    if (reduced) return;
    const colors = ['#ffd25e', '#ff8db4', '#7fdcff', '#a6e06a', '#ffffff'];
    const timers = [250, 700].map((delay, i) => window.setTimeout(() => {
      hapticSuccess();
      if (!i) playSuccess();
      [0, 1].forEach(x => void confetti({
        particleCount: 46, angle: x ? 122 : 58, spread: 62, startVelocity: 46,
        origin: { x, y: .72 }, colors, zIndex: 1330,
      }));
    }, delay));
    return () => timers.forEach(timer => window.clearTimeout(timer));
  }, [reduced]);

  return (
    <div className={styles.finale} data-many={many}>
      <div className={styles.finaleFrog}>
        <span aria-hidden className={styles.rays} />
        <div>
          <Frog width="100%" height="100%" visualOffsetY={0} indices={look} arrive="rise" greet="flip"
            placeholder={<FrogStill className={styles.finaleStill} />} />
        </div>
      </div>
      <h2>{title}</h2>
      <ul className={styles.items}>
        {prizes.map((prize) => (
          <li key={prize.kind === 'flies' ? prize.kind : prize.id}>
            <span className={styles.itemArt}><PrizeArt prize={prize} small={many} /></span>
            {prizeName(prize, event)}
          </li>
        ))}
      </ul>
      <div className={styles.finaleText}>{children}</div>
    </div>
  );
}
