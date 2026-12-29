import { useId } from 'react';
import { PIECE_PATHS, PIECE_VIEWBOX } from '@/lib/quests/puzzleShape';
import { usePuzzleEvent } from './PuzzleEventContext';
import styles from './Puzzle.module.css';

const BACKS = [
  { face: '#8cc957', edge: '#1f621c', mark: '#e6f8cf' },
  { face: '#74b544', edge: '#1f621c', mark: '#d8f2b8' },
];

const SEAM = '#1f621c';

function FrogMark({ fill, eyes }: { fill: string; eyes: string }) {
  return (
    <g transform="translate(50 52) scale(.62) translate(-50 -52)">
      <path fill={fill} d="M18 62C18 51 22 47 23 40C23 24 43 23 47 36Q50 35 53 36C57 23 77 24 77 40C78 47 82 51 82 62C82 82 18 82 18 62Z" />
      <circle cx="35" cy="42" r="5" fill={eyes} />
      <circle cx="65" cy="42" r="5" fill={eyes} />
      <path d="M41 60Q50 67 59 60" fill="none" stroke={eyes} strokeWidth="4.5" strokeLinecap="round" />
    </g>
  );
}

export function PieceShape({ tile, className, dy = 0 }: { tile: number; className?: string; dy?: number }) {
  return (
    <svg aria-hidden viewBox={PIECE_VIEWBOX} className={className}>
      <path d={PIECE_PATHS[tile]} transform={dy ? `translate(0 ${dy})` : undefined} />
    </svg>
  );
}

export function PieceBack({ tile, raised = false }: { tile: number; raised?: boolean }) {
  const id = useId();
  const { face, edge, mark } = BACKS[(Math.floor(tile / 3) + tile % 3) % 2];
  const path = PIECE_PATHS[tile];
  return (
    <svg aria-hidden viewBox={PIECE_VIEWBOX}>
      <clipPath id={id}><path d={path} /></clipPath>
      {raised && <path d={path} transform="translate(0 6)" fill={edge} />}
      <g clipPath={`url(#${id})`} strokeLinejoin="round">
        <path d={path} fill={face} stroke="#b2e07f" strokeWidth="6.4" />
        <path d={path} fill="none" stroke={SEAM} strokeWidth="1.8" />
      </g>
      <FrogMark fill={mark} eyes={face} />
    </svg>
  );
}

export function PieceBase() {
  return (
    <svg aria-hidden viewBox="0 0 300 300" className={styles.base}>
      {PIECE_PATHS.map((path, tile) => (
        <path key={tile} d={path} transform={`translate(${tile % 3 * 100} ${Math.floor(tile / 3) * 100 + 6})`} />
      ))}
    </svg>
  );
}

export function PieceFront({ tile, raised = false }: { tile: number; raised?: boolean }) {
  const { url } = usePuzzleEvent();
  return (
    <>
      {raised && <PieceShape tile={tile} dy={6} className={styles.edge} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url(`piece-${tile}`)} alt="" draggable={false} decoding="async" />
    </>
  );
}

export function PuzzlePiece({ tile, back = false, raised = true }: { tile: number; back?: boolean; raised?: boolean }) {
  return (
    <span aria-hidden className={styles.piece}>
      {back ? <PieceBack tile={tile} raised={raised} /> : <PieceFront tile={tile} raised={raised} />}
    </span>
  );
}
