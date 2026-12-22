import { PIECE_PATHS, PIECE_VIEWBOX } from '@/lib/quests/puzzleShape';
import styles from './Puzzle.module.css';

const BACKS = [
  { face: '#9a70fa', edge: '#5f35c4', mark: '#dccbff' },
  { face: '#7f54ec', edge: '#4c2aa8', mark: '#cbb6ff' },
];

export function pieceImage(tile: number) {
  return `/gala/piece-${tile}.webp`;
}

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

export function PieceBack({ tile, flat = false }: { tile: number; flat?: boolean }) {
  const { face, edge, mark } = BACKS[(Math.floor(tile / 3) + tile % 3) % 2];
  const path = PIECE_PATHS[tile];
  return (
    <svg aria-hidden viewBox={PIECE_VIEWBOX}>
      {!flat && <path d={path} transform="translate(0 6)" fill={edge} />}
      <path d={path} fill={edge} />
      <path d={path} fill={face} transform="translate(50 50) scale(.985) translate(-50 -50)" />
      <path d={path} fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="2.6"
        transform="translate(50 50.6) scale(.945) translate(-50 -50)" />
      <FrogMark fill={mark} eyes={face} />
    </svg>
  );
}

export function PieceFront({ tile, raised = false }: { tile: number; raised?: boolean }) {
  return (
    <>
      {raised && <PieceShape tile={tile} dy={6} className={styles.edge} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={pieceImage(tile)} alt="" draggable={false} decoding="async" />
    </>
  );
}

export function PuzzlePiece({ tile, back = false, raised = true }: { tile: number; back?: boolean; raised?: boolean }) {
  return (
    <span aria-hidden className={styles.piece}>
      {back ? <PieceBack tile={tile} /> : <PieceFront tile={tile} raised={raised} />}
    </span>
  );
}
