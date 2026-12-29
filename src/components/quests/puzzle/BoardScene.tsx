import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { hapticCelebrate } from '@/lib/haptics';
import { playCelebrate } from '@/lib/catchSounds';
import { PUZZLE, type Drop } from '@/lib/quests/puzzle';
import { PieceDrop, type DropPhase } from './PieceDrop';
import { PuzzleBoard, PuzzleProgress, RAIN_GAP_MS, slotOf } from './PuzzleBoard';
import { PuzzlePiece } from './PuzzlePiece';
import styles from './Puzzle.module.css';

const traySlots = Array.from({ length: PUZZLE.trade }, (_, i) => i);

export type BoardState = { pieces: number[]; duplicates: number[] };

export function BoardScene({ board, held, landed, rain, more, onLand, onFinished, children }: {
  board: BoardState;
  held: Drop | null;
  landed?: Drop | null;
  rain: number[];
  more: boolean;
  onLand: () => void;
  onFinished: () => void;
  children: ReactNode;
}) {
  const scene = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<DropPhase>('wrapped');
  const [seen, setSeen] = useState(held);
  if (held !== seen) {
    setSeen(held);
    if (held) setPhase('wrapped');
  }
  const opening = !!held && phase !== 'place' && phase !== 'landing';
  const finished = !held && !more && board.pieces.length === PUZZLE.tiles && (!!landed || !!rain.length);
  const [fused, setFused] = useState(false);
  const duplicate = !!held?.duplicate;

  useEffect(() => {
    if (!finished) return;
    const wait = 650 + rain.length * RAIN_GAP_MS;
    const fuse = window.setTimeout(() => {
      setFused(true);
      hapticCelebrate();
      playCelebrate();
    }, wait);
    const leave = window.setTimeout(onFinished, wait + 1600);
    return () => { window.clearTimeout(fuse); window.clearTimeout(leave); };
  }, [finished, rain.length, onFinished]);

  const findSlot = useCallback(() => held && (
    held.duplicate ? tray.current?.querySelector<HTMLElement>('[data-next]') : null
  ) || (held && slotOf(grid.current, held.tile)), [held]);

  return (
    <div ref={scene} className={styles.scene} data-opening={opening}>
      <div className={styles.boardArea}>
        <PuzzleBoard ref={grid} pieces={board.pieces} rain={rain} fused={fused}
          target={held && !duplicate ? held.tile : undefined}
          landed={!held && landed && !landed.duplicate ? landed.tile : undefined} />
        <PuzzleProgress count={board.pieces.length} />
        {(board.duplicates.length > 0 || duplicate) && !fused && (
          <div className={styles.tray} data-ready={board.duplicates.length >= PUZZLE.trade}>
            <span>Doubles <b>{board.duplicates.length}/{PUZZLE.trade}</b></span>
            <div ref={tray}>
              {traySlots.map(i => (
                <span key={i} data-next={(duplicate && i === Math.min(board.duplicates.length, PUZZLE.trade - 1)) || undefined}
                  data-landed={(!held && landed?.duplicate && i === board.duplicates.length - 1) || undefined}>
                  {board.duplicates[i] !== undefined && <PuzzlePiece tile={board.duplicates[i]} raised={false} />}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className={styles.lower}>
        <div ref={dock} className={styles.dock} />
        {held && phase === 'place' && <p className={styles.hint}>{duplicate ? 'You have this one. Drag it to your doubles' : 'Drag it into place'}</p>}
        {!held && !finished && <div className={styles.result}>{children}</div>}
      </div>
      {opening && <p className={styles.tapHint} data-show={phase === 'wrapped'}>Tap to flip it</p>}
      {held && <PieceDrop key={`${held.tile}-${held.source}-${board.duplicates.length}`} drop={held} phase={phase} setPhase={setPhase}
        scene={scene} dock={dock} findSlot={findSlot} onLand={onLand} />}
    </div>
  );
}
