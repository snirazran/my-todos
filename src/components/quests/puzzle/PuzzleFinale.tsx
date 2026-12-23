import { useEffect, type ReactNode } from 'react';
import confetti from 'canvas-confetti';
import { useReducedMotion } from 'framer-motion';
import Frog from '@/components/ui/frog';
import { ITEM_ART } from '@/lib/skins/itemArt.generated';
import { hapticSuccess } from '@/lib/haptics';
import { playSuccess } from '@/lib/catchSounds';
import { GALA } from '@/lib/quests/puzzle';
import styles from './Puzzle.module.css';

const items = [
  { name: 'Top hat', art: ITEM_ART[`hat:${GALA.look.hat}`] },
  { name: 'Tuxedo', art: ITEM_ART[`body:${GALA.look.body}`] },
  { name: 'Sparkler', art: ITEM_ART[`hand_item:${GALA.look.hand_item}`] },
];

export function PuzzleFinale({ title, children }: { title: string; children: ReactNode }) {
  const reduced = useReducedMotion();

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
    <div className={styles.finale}>
      <div className={styles.finaleFrog}>
        <span aria-hidden className={styles.rays} />
        <div>
          <Frog width="100%" height="100%" visualOffsetY={0} indices={GALA.look} arrive="rise" greet="tada"
            placeholder={<span aria-hidden className={styles.finaleStill} style={{ backgroundImage: `url(${GALA.frog})` }} />} />
        </div>
      </div>
      <h2>{title}</h2>
      <ul className={styles.items}>
        {items.map(({ name, art }) => (
          // eslint-disable-next-line @next/next/no-img-element
          <li key={name}><img src={art} alt="" />{name}</li>
        ))}
      </ul>
      <div className={styles.finaleText}>{children}</div>
    </div>
  );
}
