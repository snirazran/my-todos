'use client';

import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { hasItemArt } from '@/components/ui/skins/ItemArt';
import { prizeName } from '@/lib/plusPaywall';
import { pieceKey, type Prize, type SeasonPiece } from '@/lib/plus/rewards';
import { PrizeArt } from './PrizeArt';
import boardStyles from './PlusMoments.module.css';
import styles from './SeasonExample.module.css';

// Some older hand items have no standalone image in the Rive export.
export function needsPhoneArt(item: Prize['item']) {
  return item?.slot === 'hand_item' && /^(cell[ -]?phone|phone|smartphone)$/i.test(item.name.trim()) && !hasItemArt(item);
}

export function PhoneArt({ held = false }: { held?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 64 80" className={held ? styles.heldPhone : styles.art}>
      <g transform="rotate(14 32 40)">
        <rect x="12" y="5" width="40" height="70" rx="8" fill="#365275" stroke="#172e42" strokeWidth="3" />
        <rect x="16" y="12" width="32" height="52" rx="4" fill="#9ae1ef" />
        <path d="m16 42 25-30h5L16 50z" fill="#fff" opacity=".6" />
        <circle cx="32" cy="69.5" r="2.4" fill="#fff" />
        <path d="M26 9h12" stroke="#b5c9da" strokeWidth="2" strokeLinecap="round" />
        <path d="M32 50Q16 38 24 33q4-3 8 2 5-5 9-1 6 6-9 16" fill="#ff819c" stroke="#933457" strokeWidth="2" />
      </g>
    </svg>
  );
}

export type SeasonHaul = { taken: string[]; level: number };

export function SeasonBoard({ name, stops, haul, total, start, busy, onTry }: {
  name: string;
  stops: Array<{ tier: number; pieces: SeasonPiece[] }>;
  haul: SeasonHaul;
  total: number;
  start?: number;
  busy: boolean;
  onTry: (piece: SeasonPiece) => void;
}) {
  const list = useRef<HTMLUListElement>(null);
  const { taken, level } = haul;
  const at = taken.length ? taken[taken.length - 1].split('-')[0] : start ?? level;
  useEffect(() => {
    const row = list.current;
    const stop = row?.querySelector<HTMLElement>(`[data-tier="${at}"]`);
    if (row && stop) row.scrollTo({ left: stop.offsetLeft + (stop.offsetWidth - row.clientWidth) / 2, behavior: 'smooth' });
  }, [at]);
  const count = Math.min(total, taken.length);
  return (
    <section className={boardStyles.board} data-board="season" data-plus={count > 0 || undefined} aria-label="Season rewards">
      <div className={boardStyles.boardHead}>
        <Icon name="seasonPass" size={24} />
        <b>{name}</b>
        {total > 1 && count > 0 && (
          <span className={boardStyles.count} aria-live="off">
            <Icon name="frogPlus" size={34} className={boardStyles.plusMark} label="Plus" />{count}
          </span>
        )}
      </div>
      <ul className={styles.stops} ref={list} data-few={stops.length < 4 || undefined}>
        {stops.map(({ tier, pieces }, i) => (
          <li key={tier} data-tier={tier} data-reached={tier <= level} data-onward={(stops[i + 1]?.tier ?? Infinity) <= level} data-pair={pieces.length > 1 || undefined}>
            <span className={styles.tiles}>
              {pieces.map((piece) => {
                const got = taken.includes(pieceKey(piece));
                return (
                  <button type="button" key={piece.index} data-piece={pieceKey(piece)} data-got={got || undefined} disabled={got || busy}
                    aria-label={`Tier ${tier}: ${prizeName(piece.prize)}`} onClick={() => onTry(piece)}>
                    {got ? <Check size={28} strokeWidth={3.8} aria-hidden />
                      : needsPhoneArt(piece.prize.item) ? <PhoneArt /> : <PrizeArt live prize={piece.prize} className={styles.art} />}
                  </button>
                );
              })}
            </span>
            <span className={styles.tier}><i>{tier}</i></span>
          </li>
        ))}
      </ul>
    </section>
  );
}
