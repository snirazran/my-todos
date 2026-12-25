'use client';

import { useEffect, useMemo, useState, type CSSProperties, type Ref } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useGiftDrops, type GiftDrop } from '@/hooks/useGiftDrops';
import { packTierForColor } from '@/lib/packs/tiers';
import { RARITY_ORDER } from '@/lib/skins/catalog';
import { HoloPack } from './HoloPack';
import type { PeekItem } from './prizePeek';
import { PieceArt } from './PrizeThumb';
import { useFlip } from './useFlip';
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
  const [held, face] = useFlip(item);
  return (
    <span
      className={styles.fanCard}
      data-on={shown || undefined}
      style={{ '--turn': `${turn}deg`, '--reach': reach, '--order': order } as CSSProperties}
    >
      <span ref={face} className={styles.fanFrame} style={winVars(held?.rarity ?? 'common')}>
        <span className={styles.fanFace}>
          {held ? <span className={styles.fanArt} data-fill={held.kind === 'background' || undefined}><PieceArt item={held} /></span> : <i className={styles.fanBack} />}
        </span>
      </span>
    </span>
  );
}

export function PackHero({ giftId, color, live, open = live, folding = false, heroRef }: {
  giftId: string;
  color: number;
  live: boolean;
  open?: boolean;
  folding?: boolean;
  heroRef?: Ref<HTMLDivElement>;
}) {
  const still = !!useReducedMotion();
  const { data } = useGiftDrops(giftId);
  const items = useMemo(() => teaserItems(data?.drops ?? []), [data]);
  const [turn, setTurn] = useState(0);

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
    <div className={styles.pack} data-folding={folding || undefined}>
      <span aria-hidden className={styles.fan}>
        {ORDER.map((place, slot) => (
          <FanCard key={place} item={shown[slot]} order={slot} shown={open && !folding} {...FAN[place]} />
        ))}
      </span>
      <div ref={heroRef} className={styles.packBody}>
        <HoloPack tier={packTierForColor(color)} live={live} />
      </div>
    </div>
  );
}
