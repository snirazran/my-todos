'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { usePresence } from 'framer-motion';
import { Shirt, Undo2 } from 'lucide-react';
import Fly from '@/components/ui/fly';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { Icon } from '@/components/ui/Icon';
import { useGiftDrops } from '@/hooks/useGiftDrops';
import { useInventory } from '@/hooks/useInventory';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { PackHero, packContents } from './PackHero';
import { PrizeCard } from './PrizeCard';
import { PrizeSticker } from './PrizeSticker';
import { PieceArt } from './PrizeThumb';
import { BARE, isWearable, lookOf, nameOf, packOf, SLOT_NAME } from './peekWords';
import type { PeekEntry, PeekItem, PeekPrize, PeekStatus } from './prizePeek';
import { useFlip } from './useFlip';
import styles from './PrizePeek.module.css';
import winStyles from './Win.module.css';

const MYSTERY_MS = 1300;
const OUT_MS = 230;
const IN_MS = 440;
const FAN_AT_MS = 150;
const FROG_WAIT_MS = 1200;
const FLIES = [
  { x: 0, y: 14, size: 124 },
  { x: -74, y: -34, size: 66 },
  { x: 72, y: -42, size: 74 },
];

export type PeekParts = {
  hero: RefObject<HTMLElement | null>;
  art: RefObject<HTMLDivElement | null>;
  frog: RefObject<FrogHandle | null>;
};

function useShared<T>(shared: RefObject<T | null>) {
  const [attach] = useState(() => {
    let mine: T | null = null;
    return (node: T | null) => {
      if (node) {
        mine = node;
        shared.current = node;
      } else if (shared.current === mine) {
        shared.current = null;
      }
    };
  });
  return attach;
}

function MysteryArt({ pool, live }: { pool: PeekItem[]; live: boolean }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (!live || pool.length < 2) return;
    const timer = window.setInterval(() => setAt((value) => (value + 1) % pool.length), MYSTERY_MS);
    return () => window.clearInterval(timer);
  }, [pool.length, live]);
  const [held, face] = useFlip(pool[at % Math.max(1, pool.length)]);
  return (
    <span className={styles.mystery}>
      {held ? <span ref={face} className={styles.mysteryTurn}><PieceArt item={held} /></span> : <Icon name="wardrobe" className="size-full" />}
    </span>
  );
}

function PeekFrog({ frogRef, item, dressed, outfit }: {
  frogRef: (node: FrogHandle | null) => void;
  item: PeekItem;
  dressed: boolean;
  outfit: Record<string, number>;
}) {
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setDrawn(true), FROG_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div className={styles.frogIn} data-drawn={drawn || undefined}>
      <div className={winStyles.frog}>
        <Frog
          ref={frogRef}
          indices={{ ...(dressed ? outfit : BARE), [item.slot]: item.riveIndex }}
          width="100%"
          height="100%"
          visualOffsetY={0}
          oversample={dressed ? 1.2 : 1}
          onDressed={() => setDrawn(true)}
        />
      </div>
    </div>
  );
}

function CardArt({ prize, frogRef, dressed, outfit, live }: {
  prize: PeekPrize;
  frogRef: (node: FrogHandle | null) => void;
  dressed: boolean;
  outfit: Record<string, number>;
  live: boolean;
}) {
  if (prize.kind === 'flies') {
    return (
      <span className="absolute inset-0">
        {FLIES.slice(0, prize.amount === '1' ? 1 : 3).map(({ x, y, size }) => (
          <span key={x} className="absolute left-1/2 top-1/2" style={{ transform: `translate(-50%, -50%) translate(${x}px, ${y}px)` }}>
            <Fly size={size} interactive={false} oversample={1.5} alwaysPlay />
          </span>
        ))}
      </span>
    );
  }
  if (prize.kind === 'lily') {
    return <span className="absolute inset-0 grid place-items-center pt-2"><Icon name="lilyPad" className={styles.lily} /></span>;
  }
  if (prize.kind === 'mystery') return <MysteryArt pool={prize.pool} live={live} />;
  const { item } = prize;
  if (item.slot === 'background' || item.kind === 'background') {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.imageUrl} alt="" draggable={false} className="h-full w-full object-cover" />;
  }
  if (!isWearable(item)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.imageUrl} alt="" draggable={false} className={winStyles.piece} />;
  }
  return <PeekFrog frogRef={frogRef} item={item} dressed={dressed} outfit={outfit} />;
}

const MYSTERY_LINE: Record<PeekStatus, string> = {
  win: 'One of these could be yours',
  plus: 'One of these could be yours',
  ready: 'One of these is waiting for you',
  won: 'You got one of these',
  missed: 'It would have been one of these',
};

function detailOf({ prize, status }: PeekEntry, owned: number): ReactNode {
  if (prize.kind === 'flies') return 'Spend them in the shop';
  if (prize.kind === 'lily') return 'Saves your streak on a day you miss';
  if (prize.kind === 'mystery') return prize.pool.length ? MYSTERY_LINE[status] : 'A new look for your frog';
  const { item } = prize;
  const slot = SLOT_NAME[item.kind && item.kind !== 'item' ? item.kind : item.slot] ?? 'item';
  return (
    <span className="flex items-center gap-1.5">
      <i aria-hidden className={styles.dot} />
      {RARITY_CONFIG[item.rarity]?.label ?? 'New'} {slot}
      {owned > 0 && <span className="opacity-70">· you have {owned}</span>}
    </span>
  );
}

export function PeekFront({ entry, first, still, landed, settled, closing, worn, dressed, grow, way, parts, onTryOn, onOdds }: {
  entry: PeekEntry;
  first: boolean;
  still: boolean;
  landed: boolean;
  settled: boolean;
  closing: boolean;
  worn: boolean;
  dressed: boolean;
  grow: number;
  way: RefObject<number>;
  parts: PeekParts;
  onTryOn: () => void;
  onOdds: () => void;
}) {
  const [present, gone] = usePresence();
  const [opened] = useState(first);
  const [up, setUp] = useState(false);
  const [calm, setCalm] = useState(false);
  const layer = useRef<HTMLDivElement | null>(null);
  const slot = useRef<HTMLDivElement | null>(null);
  const heroRef = useShared(parts.hero);
  const artRef = useShared(parts.art);
  const frogRef = useShared(parts.frog);

  const { prize } = entry;
  const pack = packOf(prize);
  const item = prize.kind === 'item' && !pack ? prize.item : null;
  const wearable = !!item && isWearable(item);
  const look = lookOf(prize);
  const name = nameOf(prize);
  const { data: closet } = useInventory(!!item);
  const { ownedIndices } = useWardrobeIndices(wearable);
  const { data: drops } = useGiftDrops(pack?.id);
  const owned = item ? closet?.wardrobe?.inventory?.[item.id] ?? 0 : 0;
  const copies = prize.kind === 'item' ? prize.amount : 1;
  const fresh = !!item && !!closet && owned === 0 && entry.status !== 'won';
  const shown = opened ? landed : up;
  const playing = (opened ? settled : calm) && !closing;

  useLayoutEffect(() => {
    if (opened) return;
    if (still) {
      setUp(true);
      setCalm(true);
      return;
    }
    const side = way.current;
    const slide = layer.current?.animate(
      [
        { transform: `translateX(${side * 62}%) rotate(${side * 8}deg) scale(0.84)`, opacity: 0, easing: 'cubic-bezier(0.2, 0.75, 0.35, 1)' },
        { opacity: 1, offset: 0.3 },
        { transform: `translateX(${side * -2.5}%) rotate(${side * -1.6}deg) scale(1.025)`, opacity: 1, offset: 0.62, easing: 'ease-in-out' },
        { transform: 'translateX(0%) rotate(0deg) scale(1)', opacity: 1 },
      ],
      { duration: IN_MS, fill: 'backwards' },
    );
    const timers = [window.setTimeout(() => setUp(true), FAN_AT_MS), window.setTimeout(() => setCalm(true), IN_MS + 40)];
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      slide?.cancel();
    };
  }, [opened, still, way]);

  useLayoutEffect(() => {
    if (present) return;
    const node = layer.current;
    if (still || !node) {
      const next = window.setTimeout(() => gone?.());
      return () => window.clearTimeout(next);
    }
    node.style.pointerEvents = 'none';
    node.style.zIndex = '0';
    const side = way.current;
    const slide = node.animate(
      { transform: `translateX(${side * -56}%) rotate(${side * -7}deg) scale(0.86)`, opacity: 0 },
      { duration: OUT_MS, easing: 'cubic-bezier(0.45, 0.05, 0.75, 0.6)', fill: 'forwards' },
    );
    slide.onfinish = () => gone?.();
    const safety = window.setTimeout(() => gone?.(), OUT_MS + 200);
    return () => window.clearTimeout(safety);
  }, [present, still, gone, way]);

  return (
    <div ref={layer} className={styles.layer} data-pack={pack ? '' : undefined}>
      {pack ? (
        <>
          <PackHero giftId={pack.id} color={pack.riveIndex} open={shown} live={playing} folding={closing} heroRef={heroRef} />
          <div className={styles.packWords} data-on={((opened ? landed : true) && !closing && present) || undefined}>
            <h3 className={styles.packName}>{copies > 1 ? `${copies} × ${name}` : name}</h3>
            <button type="button" className={styles.odds} onClick={onOdds}>
              {packContents(drops?.drops ?? [])}
              <span aria-hidden className={styles.oddsInfo}>?</span>
              <span className="sr-only">See the chances</span>
            </button>
          </div>
        </>
      ) : (
        <PrizeCard
          slotRef={slot}
          cardRef={heroRef}
          artRef={artRef}
          rarity={look}
          name={name}
          detail={detailOf(entry, owned)}
          live={shown}
          playing={playing}
          worn={worn}
          grow={grow}
          fill={!!item && (item.slot === 'background' || item.kind === 'background')}
          sticker={copies > 1 ? <PrizeSticker copies={copies} /> : fresh ? <PrizeSticker /> : null}
          ribbon={
            wearable ? (
              <button type="button" className={styles.tryOn} data-on={shown || undefined} onClick={onTryOn}>
                {worn ? <Undo2 aria-hidden className="size-[18px]" strokeWidth={3} /> : <Shirt aria-hidden className="size-[18px]" strokeWidth={2.75} />}
                {worn ? `Just the ${item?.slot === 'hand_item' ? 'item' : SLOT_NAME[item?.slot ?? ''] ?? 'item'}` : 'Try it on'}
              </button>
            ) : null
          }
        >
          <CardArt prize={prize} frogRef={frogRef} dressed={dressed} outfit={ownedIndices} live={playing && !still} />
        </PrizeCard>
      )}
    </div>
  );
}
