'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useGiftDrops, type GiftDrop } from '@/hooks/useGiftDrops';
import { packTierForColor } from '@/lib/packs/tiers';
import { RARITY_ORDER, type Rarity } from '@/lib/skins/catalog';
import type { PeekItem } from './prizePeek';
import { PieceArt } from './PrizeThumb';
import { useCardPlay } from './useCardPlay';
import { winVars } from './winLooks';
import styles from './PrizePeek.module.css';

const FAN = [
  { turn: -35, reach: 0.96 },
  { turn: -18, reach: 0.99 },
  { turn: 0, reach: 1 },
  { turn: 18, reach: 0.99 },
  { turn: 35, reach: 0.96 },
];
const ORDER = [2, 1, 3, 0, 4];
const MOST = 15;
const SWAP_MS = 1500;

const familyOf = ({ kind, item }: GiftDrop) => (kind && kind !== 'item' ? kind : item?.slot ?? '');

export function mixFamilies<T extends GiftDrop>(drops: T[]): T[] {
  const families = new Map<string, T[]>();
  for (const drop of drops) {
    const family = familyOf(drop);
    families.set(family, [...(families.get(family) ?? []), drop]);
  }
  const rows = Array.from(families.values());
  const mixed: T[] = [];
  for (let at = 0; rows.some((row) => at < row.length); at += 1) {
    for (const row of rows) if (row[at]) mixed.push(row[at]);
  }
  return mixed;
}

function teaserItems(drops: GiftDrop[]): PeekItem[] {
  const shelves = [...RARITY_ORDER].reverse().map((rarity) => mixFamilies(drops.filter(({ item }) => item?.rarity === rarity)));
  const picked: PeekItem[] = [];
  for (let at = 0; picked.length < MOST && shelves.some((shelf) => at < shelf.length); at += 1) {
    for (const shelf of shelves) {
      const drop = shelf[at];
      if (drop?.item && picked.length < MOST) picked.push({ ...drop.item, id: drop.itemId, kind: drop.kind });
    }
  }
  return picked;
}

export function packContents(drops: GiftDrop[]) {
  const kinds = new Set(drops.map(({ kind }) => kind ?? 'item'));
  const words = [
    kinds.has('item') && 'an outfit',
    kinds.has('furniture') && 'furniture',
    kinds.has('background') && 'a background',
  ].filter((word): word is string => !!word);
  if (!words.length) return 'One surprise inside';
  return `${words.length > 1 ? `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}` : words[0]} inside`.replace(/^\w/, (letter) => letter.toUpperCase());
}

function FanCard({ item, turn, reach, order, shown }: { item: PeekItem | undefined; turn: number; reach: number; order: number; shown: boolean }) {
  const rarity: Rarity = item?.rarity ?? 'common';
  return (
    <span
      className={styles.fanCard}
      data-on={shown || undefined}
      style={{ ...winVars(rarity), '--turn': `${turn}deg`, '--reach': reach, '--order': order } as CSSProperties}
    >
      <span key={item?.id ?? 'back'} className={styles.fanFace}>
        {item ? <span className={styles.fanArt} data-fill={item.kind === 'background' || undefined}><PieceArt item={item} /></span> : <i className={styles.fanBack} />}
      </span>
    </span>
  );
}

export function PackHero({ giftId, color, live }: { giftId: string; color: number; live: boolean }) {
  const still = !!useReducedMotion();
  const pack = useRef<HTMLDivElement | null>(null);
  useCardPlay(pack, live && !still);
  const { data } = useGiftDrops(giftId);
  const items = useMemo(() => teaserItems(data?.drops ?? []), [data]);
  const [turn, setTurn] = useState(0);
  const tier = packTierForColor(color);

  useEffect(() => {
    if (!live || still || items.length <= FAN.length) return;
    const timer = window.setInterval(() => setTurn((value) => value + 1), SWAP_MS);
    return () => window.clearInterval(timer);
  }, [items.length, live, still]);

  const spare = items.length - FAN.length;
  const shown = ORDER.map((_, slot) => {
    if (spare <= 0) return items[slot];
    const swaps = Math.floor((turn + FAN.length - 1 - slot) / FAN.length);
    return items[(slot + swaps * FAN.length) % items.length];
  });

  return (
    <div className={styles.pack} data-tier={tier}>
      <span aria-hidden className={styles.fan}>
        {ORDER.map((place, slot) => (
          <FanCard key={place} item={shown[slot]} order={slot} shown={live} {...FAN[place]} />
        ))}
      </span>
      <div ref={pack} className={styles.packBody}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/packs/pack-${tier}-strip.webp`} alt="" draggable={false} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/packs/pack-${tier}-body.webp`} alt="" draggable={false} />
        <span aria-hidden className={styles.packShine} style={{ '--art': `url(/packs/pack-${tier}.webp)` } as CSSProperties}>
          <span data-foil="60" />
        </span>
      </div>
    </div>
  );
}
