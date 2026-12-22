'use client';

import { useLayoutEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { hasItemArt } from '@/components/ui/skins/ItemArt';
import { prizeName } from '@/lib/plusPaywall';
import type { PreviewPrize, Prize } from '@/lib/plus/rewards';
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

export function SeasonBoard({ prize, taken, onTry }: {
  prize: PreviewPrize;
  taken: boolean;
  onTry: (tier: number, index: number, tile: DOMRect) => void;
}) {
  const { track } = prize;
  const list = useRef<HTMLUListElement>(null);
  const picked = useRef<HTMLButtonElement>(null);
  const tiers = track?.tiers?.filter(({ plus }) => plus.length) ?? [];
  const stops = tiers.some(({ tier }) => tier === prize.tier) ? tiers : [{ tier: prize.tier, plus: track?.plus.length ? track.plus : [prize as Prize] }];
  const current = track?.currentTier ?? (prize.reached ? prize.tier : 0);
  useLayoutEffect(() => {
    const row = list.current;
    const tile = picked.current?.parentElement;
    if (row && tile) row.scrollLeft = tile.offsetLeft + (tile.offsetWidth - row.clientWidth) / 2;
  }, []);
  return (
    <section className={boardStyles.board} data-board="season" aria-label="Season rewards">
      <div className={boardStyles.boardHead}>
        <Icon name="seasonPass" size={24} />
        <b>{prize.season}</b>
      </div>
      <ul className={styles.stops} ref={list} data-few={stops.length < 4 || undefined}>
        {stops.map(({ tier, plus }) => {
          const selected = tier === prize.tier;
          const index = selected ? Math.max(0, plus.findIndex(({ reward, item }) => reward === prize.reward || (!!item && item.name === prize.item?.name))) : 0;
          const shown = selected ? prize : plus[index];
          return (
            <li key={tier} data-reached={tier <= current}>
              <button type="button" ref={selected ? picked : undefined} aria-pressed={selected} data-season-tile={selected || undefined}
                aria-label={`Tier ${tier}: ${prizeName(shown)}`}
                onClick={(event) => onTry(tier, index, event.currentTarget.getBoundingClientRect())}>
                {selected && taken ? <Check size={28} strokeWidth={3.8} aria-hidden />
                  : needsPhoneArt(shown.item) ? <PhoneArt /> : <PrizeArt live prize={shown} className={styles.art} />}
              </button>
              <span className={styles.tier}><i>{tier}</i></span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
