'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, usePresence, useReducedMotion } from 'framer-motion';
import { Check, Shirt, X } from 'lucide-react';
import Fly from '@/components/ui/fly';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { Icon } from '@/components/ui/Icon';
import { PlusButton } from '@/components/ui/plus/PlusButton';
import { GiftOddsSheet } from '@/components/ui/skins/GiftOddsSheet';
import { useGiftDrops } from '@/hooks/useGiftDrops';
import { useInventory } from '@/hooks/useInventory';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { playEquip, playPackReveal, playPop } from '@/lib/catchSounds';
import { hapticCelebrate, hapticSelect, hapticTick } from '@/lib/haptics';
import { useAutoPopupHold } from '@/lib/popupGate';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import type { Rarity } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import { PackHero, packContents } from './PackHero';
import { PrizeCard } from './PrizeCard';
import { PrizeSticker } from './PrizeSticker';
import { PieceArt, PrizeThumb } from './PrizeThumb';
import { throwWinConfetti } from './winBurst';
import { WinPrimary } from './WinButtons';
import { useHatRoom } from './useHatRoom';
import { WinTitle } from './WinTitle';
import { winVars } from './winLooks';
import { closePrizePeek, usePrizePeek, type PeekEntry, type PeekItem, type PeekPrize, type PeekRequest } from './prizePeek';
import styles from './PrizePeek.module.css';
import winStyles from './Win.module.css';

const FLY_IN_MS = 680;
const FLY_OUT_MS = 270;
const TURN_MS = 130;
const DRESS_MS = 150;
const MYSTERY_MS = 1100;
const BARE = { skin: 0, hat: 0, body: 0, hand_item: 0 };
const PACK_LOOK: Rarity[] = ['common', 'epic', 'legendary'];
const SLOT_NAME: Record<string, string> = {
  skin: 'skin',
  hat: 'hat',
  body: 'outfit',
  hand_item: 'hand item',
  background: 'background',
  furniture: 'furniture',
  container: 'pack',
};
const FLIES = [
  { x: 0, y: 14, size: 124 },
  { x: -74, y: -34, size: 66 },
  { x: 72, y: -42, size: 74 },
];

const packOf = (prize: PeekPrize) => (prize.kind === 'item' && prize.item.slot === 'container' ? prize.item : null);
const isWearable = (item: PeekItem) => item.slot in BARE && !item.imageUrl;

function lookOf(prize: PeekPrize): Rarity {
  const pack = packOf(prize);
  if (pack) return PACK_LOOK[Math.min(2, Math.max(0, pack.riveIndex))];
  if (prize.kind === 'item') return prize.item.rarity;
  if (prize.kind === 'mystery') return prize.rarity;
  return 'uncommon';
}

function nameOf(prize: PeekPrize) {
  if (prize.kind === 'item') return prize.item.name;
  if (prize.kind === 'flies') return `${prize.amount} ${prize.amount === '1' ? 'fly' : 'flies'}`;
  if (prize.kind === 'lily') return prize.amount > 1 ? `${prize.amount} Lily Pads` : 'Lily Pad';
  if (prize.name) return prize.name;
  const label = RARITY_CONFIG[prize.rarity].label;
  return `${label === 'Epic' || label === 'Uncommon' ? 'An' : 'A'} ${label.toLowerCase()} outfit`;
}

function titleOf({ status }: PeekEntry) {
  if (status === 'ready') return 'It’s yours!';
  if (status === 'won') return 'You won it!';
  if (status === 'missed') return 'So close!';
  if (status === 'plus') return 'Plus prize!';
  return 'Win this!';
}

function MysteryArt({ pool }: { pool: PeekItem[] }) {
  const still = !!useReducedMotion();
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (still || pool.length < 2) return;
    const timer = window.setInterval(() => setAt((value) => (value + 1) % pool.length), MYSTERY_MS);
    return () => window.clearInterval(timer);
  }, [pool.length, still]);
  const item = pool[at % Math.max(1, pool.length)];
  return (
    <span className={styles.mystery}>
      {item ? <span key={item.id} className={styles.mysteryTurn}><PieceArt item={item} /></span> : <Icon name="wardrobe" className="size-full" />}
    </span>
  );
}

function CardArt({ prize, frog, dressed, outfit }: {
  prize: PeekPrize;
  frog: React.RefObject<FrogHandle | null>;
  dressed: boolean;
  outfit: Record<string, number>;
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
  if (prize.kind === 'mystery') return <MysteryArt pool={prize.pool} />;
  const { item } = prize;
  if (item.slot === 'background' || item.kind === 'background') {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.imageUrl} alt="" draggable={false} className="h-full w-full object-cover" />;
  }
  if (!isWearable(item)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.imageUrl} alt="" draggable={false} className={winStyles.piece} />;
  }
  return (
    <div className={winStyles.frog}>
      <Frog
        ref={frog}
        indices={{ ...(dressed ? outfit : BARE), [item.slot]: item.riveIndex }}
        width="100%"
        height="100%"
        visualOffsetY={0}
        oversample={dressed ? 1.2 : 1}
      />
    </div>
  );
}

function detailOf(prize: PeekPrize, owned: number): ReactNode {
  if (prize.kind === 'flies') return 'Spend them in the shop';
  if (prize.kind === 'lily') return 'Saves your streak on a day you miss';
  if (prize.kind === 'mystery') return prize.pool.length ? 'One of these could be yours' : 'A new look for your frog';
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

function How({ entry }: { entry: PeekEntry }) {
  const { how, progress, status } = entry;
  const done = status === 'ready' || status === 'won';
  const total = Math.max(1, progress?.total ?? 1);
  const have = Math.min(total, Math.max(0, progress?.have ?? 0));
  return (
    <div className={styles.how}>
      <p className={styles.howText}>
        {done && <span className={styles.check}><Check aria-hidden strokeWidth={4} className="size-3.5" /></span>}
        <span>{how}</span>
      </p>
      {progress && !done && (
        <div className={styles.howRow}>
          <span aria-hidden className={styles.track}><i style={{ '--fill': have / total } as CSSProperties} /></span>
          <span className="shrink-0 tabular-nums">{have} of {total}</span>
        </div>
      )}
    </div>
  );
}

function PeekStage({ request }: { request: PeekRequest }) {
  const still = !!useReducedMotion();
  const [present, leave] = usePresence();
  const [index, setIndex] = useState(() => Math.max(0, request.entries.findIndex((entry) => entry.source === request.pick)));
  const [landed, setLanded] = useState(false);
  const [worn, setWorn] = useState(false);
  const [dressed, setDressed] = useState(false);
  const [oddsOpen, setOddsOpen] = useState(false);
  const flipper = useRef<HTMLDivElement | null>(null);
  const veil = useRef<HTMLDivElement | null>(null);
  const extras = useRef<HTMLDivElement | null>(null);
  const head = useRef<HTMLDivElement | null>(null);
  const cross = useRef<HTMLButtonElement | null>(null);
  const slot = useRef<HTMLDivElement | null>(null);
  const card = useRef<HTMLDivElement | null>(null);
  const art = useRef<HTMLDivElement | null>(null);
  const title = useRef<HTMLParagraphElement | null>(null);
  const room = useHatRoom({ worn, dressed, title, art });
  const frog = useRef<FrogHandle | null>(null);
  const timers = useRef<number[]>([]);
  const turning = useRef(false);

  const entry = request.entries[index];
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
  const { action, upgrade, status } = entry;
  const several = request.entries.length > 1;
  const copies = prize.kind === 'item' ? prize.amount : 1;
  const fresh = !!item && !!closet && owned === 0 && entry.status !== 'won';

  const later = (run: () => void, delay: number) => {
    timers.current.push(window.setTimeout(run, delay));
  };

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const journey = useCallback(() => {
    const node = flipper.current;
    const source = request.from;
    if (!node || !source?.isConnected) return null;
    const from = source.getBoundingClientRect();
    if (!from.width || from.bottom < 0 || from.top > window.innerHeight) return null;
    const to = node.getBoundingClientRect();
    return {
      source,
      x: from.left + from.width / 2 - (to.left + to.width / 2),
      y: from.top + from.height / 2 - (to.top + to.height / 2),
      scale: Math.max(0.08, Math.min(from.width / to.width, from.height / to.height)),
    };
  }, [request.from]);

  useLayoutEffect(() => {
    const node = flipper.current;
    if (!node) return;
    if (still) {
      setLanded(true);
      return;
    }
    const trip = journey() ?? { source: null, x: 0, y: 60, scale: 0.4 };
    const tile = trip.source as HTMLElement | null;
    if (tile) tile.style.visibility = 'hidden';
    const eye = 'perspective(1200px)';
    const flight = node.animate(
      [
        { transform: `translate(${trip.x}px, ${trip.y}px) scale(${trip.scale}) ${eye} rotateY(-180deg)`, easing: 'cubic-bezier(0.3, 0.55, 0.3, 1)' },
        { transform: `translate(${trip.x * 0.05}px, ${trip.y * 0.05 - 24}px) scale(1.09) ${eye} rotateY(-12deg)`, offset: 0.6, easing: 'ease-in-out' },
        { transform: `translate(0, 5px) scale(0.975) ${eye} rotateY(5deg)`, offset: 0.8, easing: 'ease-in-out' },
        { transform: `translate(0, 0) scale(1) ${eye} rotateY(0deg)` },
      ],
      { duration: FLY_IN_MS, fill: 'backwards' },
    );
    veil.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out', fill: 'backwards' });
    const arrive = window.setTimeout(() => {
      setLanded(true);
      if (look === 'legendary' || look === 'epic') hapticCelebrate();
      else hapticTick();
      playPackReveal(look);
      frog.current?.fireEmote('tada');
    }, FLY_IN_MS * 0.56);
    return () => {
      window.clearTimeout(arrive);
      flight.cancel();
      if (tile) tile.style.visibility = '';
    };
  }, []);

  useEffect(() => {
    if (present) return;
    const node = flipper.current;
    if (still || !node) {
      leave?.();
      return;
    }
    const trip = journey() ?? { source: null, x: 0, y: 40, scale: 0.7 };
    const eye = 'perspective(1200px)';
    for (const part of [extras.current, head.current, cross.current]) {
      part?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, fill: 'forwards' });
    }
    veil.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FLY_OUT_MS, easing: 'ease-in', fill: 'forwards' });
    const flight = node.animate(
      [
        { transform: `translate(0, 0) scale(1) ${eye} rotateY(0deg)`, opacity: 1 },
        { opacity: 1, offset: 0.7 },
        {
          transform: `translate(${trip.x}px, ${trip.y}px) scale(${trip.scale}) ${eye} rotateY(${trip.source ? -16 : 0}deg)`,
          opacity: trip.source ? 1 : 0,
        },
      ],
      { duration: FLY_OUT_MS, easing: 'cubic-bezier(0.5, 0, 0.75, 0.4)', fill: 'forwards' },
    );
    flight.onfinish = () => leave?.();
    const safety = window.setTimeout(() => leave?.(), FLY_OUT_MS + 200);
    return () => window.clearTimeout(safety);
  }, [present, still, journey, leave]);

  const show = (next: number) => {
    const node = flipper.current;
    if (next === index || turning.current) return;
    hapticSelect();
    const swap = () => {
      setIndex(next);
      setWorn(false);
      setDressed(false);
    };
    if (still || !node) {
      swap();
      return;
    }
    turning.current = true;
    const way = next > index ? 1 : -1;
    const eye = 'perspective(1200px)';
    node.animate([{ transform: `${eye} rotateY(0deg)` }, { transform: `${eye} rotateY(${way * -90}deg) scale(0.94)` }], {
      duration: TURN_MS,
      easing: 'ease-in',
      fill: 'forwards',
    }).onfinish = (event) => {
      swap();
      playPop();
      (event.target as Animation).cancel();
      node.animate(
        [
          { transform: `${eye} rotateY(${way * 90}deg) scale(0.94)`, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
          { transform: `${eye} rotateY(${way * -9}deg) scale(1.03)`, offset: 0.6, easing: 'ease-in-out' },
          { transform: `${eye} rotateY(0deg) scale(1)` },
        ],
        { duration: 380 },
      ).onfinish = () => {
        turning.current = false;
      };
    };
  };

  const tryOn = () => {
    if (worn) {
      setWorn(false);
      setDressed(false);
      hapticTick();
      return;
    }
    setWorn(true);
    hapticSelect();
    later(() => {
      setDressed(true);
      playEquip();
      hapticCelebrate();
      const from = art.current?.getBoundingClientRect();
      if (from) throwWinConfetti(look, from);
      frog.current?.fireEmote('celebrate');
    }, DRESS_MS);
  };

  const closeOnEmpty = (event: React.MouseEvent) => {
    const target = event.target as HTMLElement;
    if (!target.closest('[data-solid]')) closePrizePeek();
  };

  const finish = (run?: () => void) => {
    closePrizePeek();
    run?.();
  };

  return (
    <div className="contents" style={winVars(look)}>
      <Dialog.Overlay asChild forceMount>
        <div ref={veil} className={styles.veil}>
          <span aria-hidden className={styles.rays} data-on={landed || undefined} />
          <span aria-hidden className={styles.motes} data-on={landed || undefined}>
            {Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}
          </span>
        </div>
      </Dialog.Overlay>
      <Dialog.Content
        forceMount
        aria-describedby={undefined}
        className={styles.stage}
        onClick={closeOnEmpty}
        onEscapeKeyDown={(event) => {
          event.stopPropagation();
          if (!oddsOpen) return;
          event.preventDefault();
          setOddsOpen(false);
        }}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement | null)?.focus({ preventScroll: true });
        }}
      >
        <Dialog.Title className="sr-only">{`${titleOf(entry)} ${name}`}</Dialog.Title>
        <div className={styles.column}>
          <div ref={head} className={styles.head}>
            <WinTitle key={`${index}-${worn}`} text={worn ? 'Looking good!' : titleOf(entry)} rarity={look} shown={landed} lifted={worn} lift={room.lift} titleRef={title} className={styles.title} />
          </div>
          <div ref={flipper} className={styles.flipper} data-pack={pack ? '' : undefined} data-several={several || undefined} data-solid>
            <div className={styles.front}>
              {pack ? (
                <PackHero key={pack.id} giftId={pack.id} color={pack.riveIndex} live={landed} />
              ) : (
                <PrizeCard
                  key={index}
                  slotRef={slot}
                  cardRef={card}
                  artRef={art}
                  rarity={look}
                  name={name}
                  detail={detailOf(prize, owned)}
                  live={landed}
                  worn={worn}
                  grow={room.grow}
                  fill={!!item && (item.slot === 'background' || item.kind === 'background')}
                  sticker={copies > 1 ? <PrizeSticker copies={copies} /> : fresh ? <PrizeSticker /> : null}
                  ribbon={
                    wearable ? (
                      <button type="button" className={styles.tryOn} data-on={landed || undefined} onClick={tryOn} aria-pressed={worn}>
                        {worn ? <X aria-hidden className="size-4" strokeWidth={3.5} /> : <Shirt aria-hidden className="size-[18px]" strokeWidth={2.75} />}
                        {worn ? 'Take it off' : 'Try it on'}
                      </button>
                    ) : null
                  }
                >
                  <CardArt prize={prize} frog={frog} dressed={dressed} outfit={ownedIndices} />
                </PrizeCard>
              )}
            </div>
            <span aria-hidden className={cn(styles.back, pack && styles.packBack)}>{pack ? null : <i />}</span>
          </div>

          <div ref={extras} className={styles.extras} data-on={landed || undefined}>
            {pack && (
              <div className={styles.packWords}>
                <h3 className={styles.packName}>{copies > 1 ? `${copies} × ${name}` : name}</h3>
                <button type="button" data-solid className={styles.odds} onClick={() => setOddsOpen(true)}>
                  {packContents(drops?.drops ?? [])}
                  <span aria-hidden className={styles.oddsInfo}>?</span>
                  <span className="sr-only">See the chances</span>
                </button>
              </div>
            )}
            <div data-solid className="w-full"><How entry={entry} /></div>
            {several && (
              <ul data-solid className={styles.shelf} aria-label="More prizes">
                {request.entries.map((other, at) => (
                  <li key={at}>
                    <button type="button" aria-pressed={at === index} aria-label={`${nameOf(other.prize)}${other.tag ? `, ${other.tag}` : ''}`} onClick={() => show(at)}>
                      <span className={styles.thumb} data-plus={other.status === 'plus' || undefined}><PrizeThumb prize={other.prize} /></span>
                      {other.tag && <span className={styles.tag}>{other.tag}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div data-solid className="w-full">
              {upgrade ? (
                <PlusButton title={upgrade.title} sub={upgrade.sub} onClick={() => finish(upgrade.run)} />
              ) : (
                <WinPrimary look={status === 'ready' ? 'gold' : look} onClick={() => finish(action?.run)}>
                  {action?.label ?? (status === 'won' ? 'Nice!' : status === 'missed' ? 'Got it' : 'Let’s get it!')}
                </WinPrimary>
              )}
            </div>
          </div>
        </div>
        <button ref={cross} type="button" data-solid className={styles.close} onClick={() => closePrizePeek()} aria-label="Close">
          <X aria-hidden size={20} strokeWidth={3} />
        </button>
        {pack && <GiftOddsSheet open={oddsOpen} onClose={() => setOddsOpen(false)} giftId={pack.id} name={pack.name} color={pack.riveIndex} zIndex={1700} />}
      </Dialog.Content>
    </div>
  );
}

export function PrizePeekHost() {
  const request = usePrizePeek((state) => state.request);
  const open = !!request;
  useRegisterOpenSheet(open);
  useAutoPopupHold('prize-peek', open);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) closePrizePeek(); }}>
      <AnimatePresence>
        {request && (
          <Dialog.Portal key={request.key} forceMount>
            <PeekStage request={request} />
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
