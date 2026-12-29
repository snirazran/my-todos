import { useEffect, useState, type CSSProperties } from 'react';
import { ListChecks, Timer } from 'lucide-react';
import { FlyMark } from '@/components/ui/FlyAmount';
import { PRIMARY_BUTTON } from '@/components/ui/quick-add/kit';
import { hapticCelebrate, hapticImpact, hapticTick } from '@/lib/haptics';
import { playCelebrate, playPop, playThwip } from '@/lib/catchSounds';
import { PUZZLE, type PuzzleView } from '@/lib/quests/puzzle';
import { prizeList, prizeWords } from '@/lib/quests/puzzleEvent';
import { Fireworks } from './GalaSky';
import { usePuzzleEvent } from './PuzzleEventContext';
import { PieceBack, PieceBase, PieceFront, PuzzlePiece } from './PuzzlePiece';
import styles from './Puzzle.module.css';

const tiles = Array.from({ length: PUZZLE.tiles }, (_, i) => i);
const PEEKS = 3;

type Phase = 'mystery' | 'cascade' | 'shown' | 'how';

const distance = (a: number, b: number) =>
  Math.hypot(a % 3 - b % 3, Math.floor(a / 3) - Math.floor(b / 3));

export function PuzzleIntro({ total, action, onDone }: { total: PuzzleView['total']; action: string; onDone: () => void }) {
  const event = usePuzzleEvent();
  const { noun, is } = prizeWords(event.prizes);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [phase, setPhase] = useState<Phase>('mystery');

  useEffect(() => {
    if (phase !== 'cascade') return;
    const origin = flipped[PEEKS - 1];
    const waiting = tiles.filter(tile => !flipped.includes(tile)).sort((a, b) => distance(a, origin) - distance(b, origin));
    const timers = waiting.map((tile, i) => window.setTimeout(() => {
      setFlipped(current => [...current, tile]);
      hapticTick();
      playPop(PEEKS + i);
    }, 420 + i * 105));
    timers.push(window.setTimeout(() => {
      hapticCelebrate();
      playCelebrate();
      setPhase('shown');
    }, 420 + waiting.length * 105 + 420));
    return () => timers.forEach(timer => window.clearTimeout(timer));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  function flip(tile: number) {
    if (phase !== 'mystery' || flipped.includes(tile)) return;
    const next = [...flipped, tile];
    hapticImpact();
    playPop(flipped.length);
    setFlipped(next);
    if (next.length === PEEKS) setPhase('cascade');
  }

  function explain() {
    playThwip({ duration: .24 });
    setFlipped([]);
    setPhase('how');
  }

  const how = phase === 'how';
  return (
    <div className={styles.intro} data-phase={phase}>
      {phase === 'shown' && <Fireworks />}
      <div className={styles.introTitle} key={phase === 'cascade' ? 'mystery' : phase} aria-live="polite">
        {phase === 'shown' ? <>
          <h2>{event.title}{noun === 'outfit' && ' outfit'}</h2>
          <p>{prizeList(event)}!</p>
        </> : how ? <>
          <h2>Collect all {PUZZLE.tiles} pieces</h2>
          <p>Finish the puzzle and the {noun} {is} yours.</p>
        </> : <>
          <h2>What’s hiding here?</h2>
          <p>Flip a few pieces and take a peek.</p>
        </>}
      </div>
      <div className={styles.introBoard}>
        <div className={styles.grid}>
          <PieceBase />
          {tiles.map(tile => {
            const open = flipped.includes(tile);
            return (
              <button key={tile} type="button" className={styles.flip} data-open={open}
                aria-label={open ? `Piece ${tile + 1}, flipped` : `Flip piece ${tile + 1}`}
                disabled={phase !== 'mystery'}
                style={{ '--i': tile, '--wave': Math.floor(tile / 3) + tile % 3 } as CSSProperties}
                onClick={() => flip(tile)}>
                <span className={styles.flipDrop}>
                  <span className={styles.flipper}>
                    <span className={styles.face} data-back><PieceBack tile={tile} /></span>
                    <span className={styles.face}><PieceFront tile={tile} /></span>
                  </span>
                </span>
              </button>
            );
          })}
          <span aria-hidden className={styles.picture} style={{ backgroundImage: `url(${event.url('scene')})` }}><i /></span>
        </div>
      </div>
      {how && <ul className={styles.rules}>
        <li><span><FlyMark size={32} alwaysPlay /></span><div><strong>First task of the day</strong>Earns you a piece</div><PuzzlePiece tile={8} back raised={false} /></li>
        <li><span><ListChecks size={23} strokeWidth={2.6} /></span><div><strong>All daily quests</strong>Earn a bonus piece</div><PuzzlePiece tile={7} back raised={false} /></li>
        <li><span><Timer size={23} strokeWidth={2.6} /></span><div><strong>{total} days to finish</strong>{total < event.days ? 'The event is ending soon' : 'Starts with your first task'}</div></li>
      </ul>}
      <div className={styles.introAction}>
        {phase === 'shown' && <button type="button" className={PRIMARY_BUTTON} onClick={explain}>How do I get it?</button>}
        {how && <button type="button" className={PRIMARY_BUTTON} onClick={onDone}>{action}</button>}
        {(phase === 'mystery' || phase === 'cascade') && <span aria-hidden className={styles.pips}>
          {Array.from({ length: PEEKS }, (_, i) => <i key={i} data-on={flipped.length > i} />)}
        </span>}
      </div>
    </div>
  );
}
