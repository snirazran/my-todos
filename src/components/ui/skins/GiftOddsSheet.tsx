'use client';

import { useEffect, useMemo, useState, type CSSProperties, type SyntheticEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { PackHero, mixFamilies } from '@/components/ui/win/PackHero';
import { PieceArt } from '@/components/ui/win/PrizeThumb';
import { winVars } from '@/components/ui/win/winLooks';
import { useRoomConcept } from '@/hooks/useRoomConcept';
import { useGiftDrops, type GiftDrop, type GiftDrops, type GiftMechanics } from '@/hooks/useGiftDrops';
import { packTierForColor } from '@/lib/packs/tiers';
import { RARITY_ORDER, type Rarity } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import styles from './GiftOddsSheet.module.css';

const FIRST_LOOK = 8;

type Shelf = { rarity: Rarity; pct: number; prizes: (GiftDrop & { pct: number })[] };

function shelvesOf({ drops, dropMode, rarityDrops }: GiftDrops): Shelf[] {
  const total = drops.reduce((sum, { chance }) => sum + Math.max(0, chance), 0);
  const weights = rarityDrops.reduce((sum, { chance }) => sum + Math.max(0, chance), 0);
  return [...RARITY_ORDER].reverse().flatMap((rarity) => {
    const found = drops
      .filter((drop) => drop.chance > 0 && (drop.item?.rarity ?? 'common') === rarity)
      .map((drop) => ({ ...drop, pct: (drop.chance / total) * 100 }));
    const prizes = dropMode === 'rarity' ? mixFamilies(found) : found.sort((a, b) => b.pct - a.pct);
    const weight = rarityDrops.find((entry) => entry.rarity === rarity)?.chance ?? 0;
    const pct = prizes.length
      ? prizes.reduce((sum, prize) => sum + prize.pct, 0)
      : dropMode === 'rarity' && !total && weights ? (weight / weights) * 100 : 0;
    return pct > 0 ? [{ rarity, pct, prizes }] : [];
  });
}

const percent = (value: number) =>
  value >= 10 ? `${Math.round(value)}%` : value >= 0.1 ? `${Number(value.toFixed(1))}%` : value >= 0.01 ? `${value.toFixed(2)}%` : '<0.01%';

const frequency = (pct: number) => (pct > 60 ? 'Most packs' : pct > 40 ? 'About half of packs' : `About 1 in ${Math.round(100 / pct)} packs`);

function ShelfRow({ shelf, widest, order, open, shown, single, onToggle }: {
  shelf: Shelf;
  widest: number;
  order: number;
  open: boolean;
  shown: boolean;
  single: boolean;
  onToggle: () => void;
}) {
  const [all, setAll] = useState(false);
  const { rarity, pct, prizes } = shelf;
  const label = RARITY_CONFIG[rarity].label;
  const visible = all ? prizes : prizes.slice(0, FIRST_LOOK);
  return (
    <li className={styles.shelf} style={{ ...winVars(rarity), '--order': order } as CSSProperties} data-open={open || undefined}>
      <button type="button" className={styles.row} aria-expanded={open} disabled={!prizes.length} onClick={onToggle}>
        <span aria-hidden className={styles.samples}>
          {prizes.slice(0, 3).reverse().map((prize) => (
            <span key={prize.itemId} className={styles.sample}>
              {prize.item && <PieceArt item={{ ...prize.item, id: prize.itemId, kind: prize.kind }} />}
            </span>
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className={styles.top}>
            <span className={styles.rarity}>{label}</span>
            <span className={styles.pct}>{percent(pct)}</span>
          </span>
          <span className={styles.bar}>
            <i data-on={shown || undefined} style={{ '--fill': Math.max(0.035, pct / widest) } as CSSProperties} />
          </span>
          <span className={styles.often}>{frequency(pct)}</span>
        </span>
        {prizes.length > 0 && <ChevronDown aria-hidden className={cn('size-5 shrink-0 text-muted-foreground transition-transform duration-200', open && 'rotate-180')} strokeWidth={3} />}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.3, 0.8, 0.3, 1] }}
            className="overflow-hidden"
          >
            <ul className={styles.grid}>
              {visible.map((prize) => (
                <li key={prize.itemId}>
                  <span className={styles.prize}>{prize.item && <PieceArt item={{ ...prize.item, id: prize.itemId, kind: prize.kind }} />}</span>
                  <span className={styles.prizeName}>{prize.item?.name ?? prize.itemId}</span>
                  {single && <span className={styles.prizePct}>{percent(prize.pct)}</span>}
                </li>
              ))}
            </ul>
            {prizes.length > visible.length && (
              <button type="button" className={styles.more} onClick={() => setAll(true)}>
                Show all {prizes.length}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

function DrawRules({ mechanics }: { mechanics: GiftMechanics }) {
  const roomConcept = useRoomConcept();
  const rows = [
    ['Every pack', 'Holds exactly one prize. It is never empty.'],
    [
      'Luck',
      `This pack adds ${mechanics.luckPerReveal} Luck. Past ${mechanics.softPityLuck} Luck, the legendary chance climbs by ${mechanics.softPityBonusPoints} points with every pack. At ${mechanics.hardPityLuck} Luck, a legendary is guaranteed.`,
    ],
    ['Epic or better', `Guaranteed at ${mechanics.epicPityLuck} Luck. Winning one starts the count again.`],
    ['New prizes first', `Within a rarity, prizes you don’t have are ${mechanics.newFirstWeight}× more likely than ones you do.`],
    ['Wishlist', `${mechanics.wishlistRedirectPercent}% of packs draw from the wishlist items you don’t have yet.`],
    roomConcept
      ? ['Furniture', 'Room furniture is mixed in with clothes at every rarity.']
      : ['Backgrounds', `About ${Math.round(mechanics.backgroundSharePercent)}% of each rarity is a background instead of clothes.`],
    ['Extras', 'A second copy stacks as ×2 and counts toward trade-ups.'],
    ...(mechanics.tierBumpEnabled
      ? [['Completed sets', 'Once you have every common or uncommon, a prize of that rarity moves up one rarity.']]
      : []),
  ];
  return (
    <dl className={styles.rules}>
      {rows.map(([term, text]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  );
}

const TIER_LOOK: Rarity[] = ['common', 'epic', 'legendary'];
const TIER_RANK = { simple: 0, fancy: 1, amazing: 2 };

export function GiftOddsSheet({ open, onClose, giftId, name, color, zIndex = 1300 }: {
  open: boolean;
  onClose: () => void;
  giftId: string;
  name: string;
  color: number;
  zIndex?: number;
}) {
  const still = !!useReducedMotion();
  const { data, error, isLoading } = useGiftDrops(open ? giftId : null);
  const [shelfOpen, setShelfOpen] = useState<Rarity | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const shelves = useMemo(() => (data ? shelvesOf(data) : []), [data]);
  const widest = Math.max(1, ...shelves.map(({ pct }) => pct));
  const look = TIER_LOOK[TIER_RANK[packTierForColor(color)]];
  const stop = (event: SyntheticEvent) => event.stopPropagation();

  useEffect(() => {
    if (open) return;
    setShelfOpen(null);
    setRulesOpen(false);
  }, [open]);

  return (
    <span className="contents" onClick={stop} onMouseDown={stop} onPointerDown={stop}>
      <BaseSheet
        open={open}
        onOpenChange={(next) => { if (!next) onClose(); }}
        className="max-h-[90dvh] sm:max-h-[min(760px,calc(100dvh-3rem))] sm:max-w-[430px]"
        backdropClassName="pointer-events-auto"
        zIndex={zIndex}
        hideHandle
        closeAriaLabel="Close chances"
        closeButtonClassName="size-11 bg-black/20 text-white hover:bg-black/30 hover:text-white"
      >
        {({ bindScroll, dragControls, isDesktop, entered }) => (
          <div ref={bindScroll} className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
            <div className={styles.hero} style={winVars(look)} onPointerDown={(event) => { if (!isDesktop) dragControls.start(event); }}>
              <span aria-hidden className={styles.heroRays} />
              {!isDesktop && <span aria-hidden className={styles.handle} />}
              <div className={styles.heroPack}><PackHero giftId={giftId} color={color} live={entered || still} /></div>
              <h3 className={styles.name}>{name}</h3>
              <p className={styles.line}>One prize in every pack</p>
            </div>
            <div className="px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-4 sm:px-5 sm:pb-5">
              {isLoading ? (
                <div className="space-y-2.5" aria-label="Loading the chances">
                  {[0, 1, 2, 3, 4].map((row) => <div key={row} className="h-[76px] animate-pulse rounded-[20px] bg-muted/60" />)}
                </div>
              ) : error || !shelves.length ? (
                <p className="rounded-[20px] bg-muted/50 p-5 text-center text-[15px] font-bold text-muted-foreground">
                  {error ? 'The chances didn’t load. Close this and try again.' : 'This pack has no prizes yet.'}
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {shelves.map((shelf, order) => (
                    <ShelfRow
                      key={shelf.rarity}
                      shelf={shelf}
                      widest={widest}
                      order={order}
                      shown={entered || still}
                      open={shelfOpen === shelf.rarity}
                      single={data?.dropMode !== 'rarity'}
                      onToggle={() => setShelfOpen((current) => (current === shelf.rarity ? null : shelf.rarity))}
                    />
                  ))}
                </ul>
              )}
              {data?.mechanics && shelves.length > 0 && (
                <>
                  <button type="button" aria-expanded={rulesOpen} onClick={() => setRulesOpen((value) => !value)} className={styles.rulesButton}>
                    How the draw works
                    <ChevronDown aria-hidden className={cn('size-[18px] transition-transform duration-200', rulesOpen && 'rotate-180')} strokeWidth={3} />
                  </button>
                  <AnimatePresence initial={false}>
                    {rulesOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
                        className="overflow-hidden"
                      >
                        <DrawRules mechanics={data.mechanics} />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}
            </div>
          </div>
        )}
      </BaseSheet>
    </span>
  );
}
