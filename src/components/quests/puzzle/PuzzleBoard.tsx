import { useEffect, useRef, type CSSProperties, type Ref } from 'react';
import { hapticHeavy, hapticSelect, hapticTick } from '@/lib/haptics';
import { playPop } from '@/lib/catchSounds';
import { PUZZLE } from '@/lib/quests/puzzle';
import { GalaFrog } from './GalaSky';
import { usePuzzleEvent } from './PuzzleEventContext';
import { PieceShape, PuzzlePiece } from './PuzzlePiece';
import styles from './Puzzle.module.css';

const tiles = Array.from({ length: PUZZLE.tiles }, (_, i) => i);
const sparks = Array.from({ length: 10 }, (_, i) => i * 36);

export const RAIN_GAP_MS = 230;

export function slotOf(board: HTMLElement | null, tile: number) {
  return board?.querySelector<HTMLElement>(`[data-slot="${tile}"]`) ?? null;
}

function Paw() {
  return (
    <svg aria-hidden className={styles.paw} viewBox="0 0 60 46">
      <path fill="#90dc72" stroke="#050505" strokeWidth="5" strokeLinejoin="round"
        d="M5 21C5 8 17 3 30 3S55 8 55 21V31C55 41 42 43 39 34C38 45 22 45 21 34C18 43 5 41 5 31Z" />
    </svg>
  );
}

function nudge(cell: HTMLElement, placed: boolean) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  cell.firstElementChild?.animate(placed ? [
    { transform: 'none' },
    { transform: 'translateY(-7%) scale(1.07)', offset: .4 },
    { transform: 'none' },
  ] : [
    { transform: 'none' },
    { transform: 'translateY(-4%) rotate(-5deg)', offset: .25 },
    { transform: 'rotate(4deg)', offset: .55 },
    { transform: 'rotate(-2deg)', offset: .8 },
    { transform: 'none' },
  ], { duration: placed ? 320 : 420, easing: 'ease-out' });
}

export function PuzzleBoard({ ref, pieces, target, landed, rain = [], fused = false }: {
  ref?: Ref<HTMLDivElement>;
  pieces: number[];
  target?: number;
  landed?: number;
  rain?: number[];
  fused?: boolean;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const { url } = usePuzzleEvent();

  useEffect(() => {
    if (landed === undefined || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    frame.current?.animate([
      { transform: 'none' },
      { transform: 'translateY(9px) scale(.985)', offset: .22 },
      { transform: 'translateY(-4px)', offset: .58 },
      { transform: 'none' },
    ], { duration: 420, easing: 'ease-out' });
  }, [landed]);

  useEffect(() => {
    if (!rain.length) return;
    const timers = rain.map((_, i) => window.setTimeout(() => {
      hapticHeavy();
      playPop(i * 2);
    }, 300 + i * RAIN_GAP_MS));
    return () => timers.forEach(timer => window.clearTimeout(timer));
  }, [rain]);

  return (
    <div className={styles.boardWrap} data-landed={landed !== undefined} data-fused={fused}>
      <GalaFrog className={styles.peek} />
      <div ref={frame} className={styles.frame}>
        <Paw />
        <Paw />
        <div ref={ref} className={styles.grid} role="img" aria-label={`${pieces.length} of ${PUZZLE.tiles} pieces placed`}>
          {tiles.map(tile => {
            const placed = pieces.includes(tile);
            const drop = rain.indexOf(tile);
            return (
              <div key={tile} data-slot={tile} className={styles.slot} data-state={tile === target ? 'target' : placed ? 'placed' : 'locked'}
                onClick={event => {
                  if (tile === target || fused) return;
                  nudge(event.currentTarget, placed);
                  if (placed) { hapticTick(); playPop(tile % 4); } else { hapticSelect(); }
                }}>
                {drop >= 0 && <span className={styles.slotPiece}><PuzzlePiece tile={tile} back raised={false} /></span>}
                {tile === target ? <PieceShape tile={tile} className={styles.well} /> :
                  <span className={styles.slotPiece} data-rain={drop >= 0 || undefined} style={drop >= 0 ? { animationDelay: `${drop * RAIN_GAP_MS}ms` } : undefined}>
                    <PuzzlePiece tile={tile} back={!placed} raised={false} />
                  </span>}
                {(landed === tile || drop >= 0) && (
                  <span aria-hidden className={styles.impact} style={drop >= 0 ? { '--wait': `${300 + drop * RAIN_GAP_MS}ms` } as CSSProperties : undefined}>
                    <PieceShape tile={tile} />
                    {sparks.map(angle => <i key={angle} style={{ rotate: `${angle}deg` }}><b /></i>)}
                  </span>
                )}
              </div>
            );
          })}
          <span aria-hidden className={styles.picture} style={{ backgroundImage: `url(${url('scene')})` }}><i /></span>
        </div>
      </div>
    </div>
  );
}

export function PuzzleProgress({ count }: { count: number }) {
  return (
    <div className={styles.progress}>
      <span className={styles.fill} style={{ transform: `translateX(${100 * count / PUZZLE.tiles - 100}%)` }} />
      {tiles.slice(1).map(i => <i key={i} style={{ left: `${100 * i / PUZZLE.tiles}%` }} />)}
      <span className={styles.count}>{count} / {PUZZLE.tiles}<span className="sr-only"> pieces</span></span>
    </div>
  );
}
