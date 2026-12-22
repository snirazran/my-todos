'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Check, Lock, Plus } from 'lucide-react';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { PondSticker } from '@/components/ui/friends/PondSticker';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { Icon, type IconName } from '@/components/ui/Icon';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import type { FrogStampIndices } from '@/lib/frogStampEngine';
import type { Sticker } from '@/lib/friends/gifts';
import { prizeName } from '@/lib/plusPaywall';
import type { Prize } from '@/lib/plus/rewards';
import { SAVED_LOOKS_FREE, SAVED_LOOKS_PLUS } from '@/lib/skins/looks';
import { DEFAULT_SHOP_SALES } from '@/lib/skins/shopSales';
import { byId } from '@/lib/skins/catalog';
import { FREE_TAG_LIMIT, PREMIUM_TAG_LIMIT } from '@/lib/tags/limits';
import { LilyPadArt, Sparkles } from './PondArt';
import { FlyArt, PrizeArt } from './PrizeArt';
import styles from './PlusMoments.module.css';

export type Phase = 'idle' | 'run' | 'done';
export type Piece = { slot: 'skin' | 'hat' | 'body' | 'hand_item'; riveIndex: number };

export function useBeats(phase: Phase, times: number[], onBeat: (beat: number) => void, onDone: () => void) {
  const [beat, setBeat] = useState(0);
  const latest = useRef({ times, onBeat, onDone });
  useEffect(() => { latest.current = { times, onBeat, onDone }; });
  useEffect(() => {
    if (phase !== 'run') return;
    const { times } = latest.current;
    const timers = times.map((at, index) => setTimeout(() => {
      setBeat(index + 1);
      latest.current.onBeat(index);
      if (index === times.length - 1) latest.current.onDone();
    }, at));
    return () => {
      timers.forEach(clearTimeout);
      setBeat(0);
    };
  }, [phase]);
  return phase === 'idle' ? 0 : phase === 'done' ? times.length : beat;
}

export function LaneTag({ lane }: { lane: 'free' | 'plus' }) {
  return (
    <span className={styles.laneTag} data-lane={lane}>
      {lane === 'plus' && <Icon name="frogPlus" size={19} />}{lane === 'plus' ? 'Plus' : 'Free'}
    </span>
  );
}

export function PrizePair({ free, plus }: {
  free?: { art: ReactNode; name: string };
  plus?: { art: ReactNode; name: string };
}) {
  return (
    <div className={styles.pair} aria-live="polite">
      {free && (
        <span className={styles.half} data-lane="free">
          <LaneTag lane="free" /><span className={styles.halfArt}>{free.art}</span><b>{free.name}</b>
        </span>
      )}
      {plus && (
        <>
          <span className={styles.and}><Plus size={17} strokeWidth={4.5} aria-hidden /></span>
          <span className={styles.half} data-lane="plus">
            <LaneTag lane="plus" /><span className={styles.halfArt}>{plus.art}</span><b>{plus.name}</b>
          </span>
        </>
      )}
    </div>
  );
}

export const sampleLooks: FrogStampIndices[] = [
  { hat: 6, body: 28, hand_item: 8 },
  { hat: 21, body: 20, hand_item: 16 },
  { hat: 10, body: 13, hand_item: 13 },
  { hat: 23, body: 9, hand_item: 20 },
  { hat: 31, body: 41, hand_item: 35 },
  { hat: 3, body: 6, hand_item: 5 },
  { hat: 17, body: 7, hand_item: 6 },
  { hat: 51, body: 66, hand_item: 52 },
  { hat: 40, body: 54, hand_item: 33 },
  { hat: 2, body: 5, hand_item: 41 },
  { hat: 45, body: 0, hand_item: 45 },
  { hat: 44, body: 60, hand_item: 44 },
];

const hat = (riveIndex: number): Piece => ({ slot: 'hat', riveIndex });
const body = (riveIndex: number): Piece => ({ slot: 'body', riveIndex });
const hand = (riveIndex: number): Piece => ({ slot: 'hand_item', riveIndex });

const wishes = [hat(18), hand(3), body(28), hat(31), hat(2), hand(27), body(60), hat(1), hand(42), hat(44)];
const specials = [
  hat(21), hand(1), body(1), hat(6), hand(29), body(9),
  hat(45), hand(44), body(5), hat(1), hand(27), hat(44),
];
export const refreshes = [
  [hat(17), body(28), hand(2)],
  [hat(23), body(41), hand(3)],
  [hat(2), body(60), hand(45)],
  [hat(44), body(5), hand(27)],
];

const tagColors = ['#f4727f', '#f79a4d', '#f0bd31', '#8fc93f', '#3fb977', '#35b8b5', '#4aa3ea', '#7b83ee', '#b076e6', '#ec74b8'];

type Board = {
  title: string;
  icon: IconName;
  free: number;
  total: number;
  columns: number;
  pieces?: Piece[];
  looks?: FrogStampIndices[];
};

export const boards = {
  looks: {
    title: 'Saved looks', icon: 'closetSaved', free: SAVED_LOOKS_FREE, total: SAVED_LOOKS_PLUS,
    columns: 6, looks: sampleLooks,
  },
  wishlist: { title: 'Wishlist', icon: 'saved', free: 4, total: wishes.length, columns: 5, pieces: wishes },
  special: {
    title: 'Today’s Specials', icon: 'store', free: DEFAULT_SHOP_SALES.freeSlots,
    total: DEFAULT_SHOP_SALES.freeSlots + DEFAULT_SHOP_SALES.plusSlots, columns: 6, pieces: specials,
  },
  tags: { title: 'Your tags', icon: 'planner', free: FREE_TAG_LIMIT, total: PREMIUM_TAG_LIMIT, columns: 10 },
} satisfies Record<string, Board>;
export type BoardId = keyof typeof boards;

export function boardLook(id: BoardId, index: number): FrogStampIndices | undefined {
  const board: Board = boards[id];
  const piece = board.pieces?.[index];
  return board.looks?.[index] ?? (piece && { [piece.slot]: piece.riveIndex });
}

export function LimitBoard({ id, phase, picked, onBeat, onDone, onPick }: {
  id: BoardId;
  phase: Phase;
  picked?: number;
  onBeat: (index: number, step: number) => void;
  onDone: () => void;
  onPick: (index: number) => void;
}) {
  const board: Board = boards[id];
  const { free, total } = board;
  const gap = total > 20 ? 36 : id === 'looks' ? 235 : 165;
  const added = useBeats(phase, Array.from({ length: total - free }, (_, i) => 260 + i * gap),
    (step) => onBeat(free + step, step), onDone);
  const count = free + added;
  const tryable = phase === 'done' && !!(board.pieces || board.looks);
  return (
    <div className={styles.board} data-board={id} data-plus={added > 0}>
      <div className={styles.boardHead}>
        <Icon name={board.icon} size={24} />
        <b>{board.title}</b>
        <span className={styles.count} aria-live="off">
          <small>{added > 0 ? 'Plus' : 'Free'}</small>{count}
        </span>
      </div>
      <ul style={{ '--columns': board.columns } as CSSProperties}>
        {Array.from({ length: total }, (_, i) => {
          const filled = i < count;
          const art = board.looks ? (
            <FrogSnapshot indices={board.looks[i]} width="100%" height="112%" visualOffsetY={0} className={styles.lookArt} />
          ) : board.pieces ? <ItemArt item={board.pieces[i]} /> : null;
          const tile = <>
            {art && <span className={styles.tileArt}>{art}</span>}
            {!filled && <Lock className={styles.lock} size={15} strokeWidth={3} aria-hidden />}
          </>;
          return (
            <li key={i} data-lane={i < free ? 'free' : 'plus'} data-filled={filled} data-picked={picked === i}
              style={{ '--tag': tagColors[(i + Math.floor(i / 10) * 3) % tagColors.length] } as CSSProperties}>
              {id === 'tags' ? <span /> : (
                <button type="button" disabled={!tryable} aria-label={`Try ${board.looks ? 'look' : 'item'} ${i + 1}`} onClick={() => onPick(i)}>{tile}</button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function RefreshBoard({ turn, trade }: { turn: number; trade: boolean }) {
  const row = refreshes[turn] ?? refreshes[0];
  const left = refreshes.length - 1 - turn;
  const tiles = trade ? row.slice(0, 1) : row;
  return (
    <div className={styles.board} data-board={trade ? 'trade' : 'refresh'}>
      <div className={styles.boardHead}>
        <Icon name={trade ? 'trade' : 'store'} size={24} />
        <b>{trade ? 'Your trade' : 'Today’s picks'}</b>
        {trade ? <span className={styles.noAds}>No ads</span> : (
          <span className={styles.tokens} role="img" aria-label={`${left} refreshes left`}>
            {refreshes.slice(1).map((_, i) => <i key={i} data-used={i >= left}><Icon name="shuffle" size={17} /></i>)}
          </span>
        )}
      </div>
      <div className={styles.reels} aria-live="polite">
        {tiles.map((piece, i) => (
          <span key={i} className={styles.reel}>
            <span key={turn} className={styles.reelCard} data-fresh={turn > 0} style={{ animationDelay: `${i * 90}ms` }}>
              <ItemArt item={piece} />
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

export type Offer = Piece & { name?: string; price?: number; salePrice?: number };

export function OfferTile({ item, sale, phase, onBeat, onDone }: {
  item: Offer;
  sale: boolean;
  phase: Phase;
  onBeat: (beat: number) => void;
  onDone: () => void;
}) {
  const beat = useBeats(phase, sale ? [180, 1000, 1640] : [90, 560, 1200], onBeat, onDone);
  const { price, salePrice } = item;
  const [fresh] = useState(phase !== 'done');
  return (
    <>
      {phase !== 'done' && <div className={styles.offer} data-sale={sale} data-beat={beat} aria-hidden>
        {beat < 2 && <span className={styles.offerArt}><ItemArt item={item} /></span>}
        {sale ? (
          <>
            {beat > 0 && <span className={styles.stamp}>{DEFAULT_SHOP_SALES.saleDiscountPercent}%<small>off</small></span>}
            {!!price && (
              <span className={styles.tag}>
                <span className={styles.tagFly}><FlyArt fill={1.5} /></span>
                <s data-cut={beat > 0}>{price}</s>
                {beat > 0 && <b>{salePrice ?? Math.ceil(price / 2)}</b>}
              </span>
            )}
          </>
        ) : (
          <span className={styles.padlock}><Lock size={20} strokeWidth={3} /></span>
        )}
      </div>}
      {fresh && beat >= 2 && (
        <span className={styles.toss} data-landed={phase === 'done'} data-slot={item.slot} aria-hidden><ItemArt item={item} /></span>
      )}
    </>
  );
}

const samplePrizes: Prize[] = [
  { reward: { type: 'BOX', itemId: 'gift_box_legendary', amount: 1 }, item: { ...byId.gift_box_legendary, slot: 'container' } },
];
const spots = [
  [[50, -13]],
  [[29, -9], [71, -9]],
  [[17, -3], [50, -17], [83, -3]],
];

export function LeapGifts({ prizes, landed, phase, onOpen, onBeat, onDone }: {
  prizes: Prize[];
  landed: boolean;
  phase: Phase;
  onOpen: () => void;
  onBeat: (beat: number) => void;
  onDone: () => void;
}) {
  const frozen = !!useReducedMotion();
  const shown = (prizes.length ? prizes : samplePrizes).slice(0, 3);
  const beat = useBeats(phase, [620, ...shown.map((_, i) => 1120 + i * 430), 1500 + shown.length * 430], onBeat, onDone);
  const box = (lane: 'free' | 'plus') => (
    <span className={styles.leapBox}>
      <GiftRive className="size-full" color={byId[lane === 'plus' ? 'gift_box_legendary' : 'gift_box_1'].riveIndex}
        paused={frozen} ambient={lane === 'plus' ? 'jump' : undefined} triggerOpen={lane === 'plus' && phase !== 'idle'} />
    </span>
  );
  return (
    <>
      <div className={styles.leapGift} data-lane="free">
        <LilyPadArt />{box('free')}
        <span className={styles.lane}>{landed && <Check size={14} strokeWidth={4} aria-hidden />}Free</span>
      </div>
      <button type="button" className={styles.leapGift} data-lane="plus" data-open={phase !== 'idle'} onClick={onOpen}
        aria-label="Open the Plus gift" aria-disabled={phase !== 'idle'}>
        <LilyPadArt />{box('plus')}
        {phase === 'idle' && <Sparkles />}
        <span className={styles.lane}><Icon name="frogPlus" size={19} />Plus</span>
      </button>
      <ul className={styles.haul} aria-live="polite">
        {shown.map((prize, i) => beat > i && (
          <li key={i} data-still={phase === 'done' || undefined}
            style={{ '--x': `${spots[shown.length - 1][i][0]}cqw`, '--y': `${spots[shown.length - 1][i][1]}cqw` } as CSSProperties}>
            <span data-fly={prize.reward.type === 'FLIES' || undefined}><PrizeArt live prize={prize} className={styles.haulArt} /></span>
            <b>{prizeName(prize)}</b>
          </li>
        ))}
      </ul>
    </>
  );
}

export function StickerFriend({ sticker, phase, onBeat, onDone }: {
  sticker: Sticker;
  phase: Phase;
  onBeat: (beat: number) => void;
  onDone: () => void;
}) {
  useBeats(phase, [60, 760, 1000], onBeat, onDone);
  return (
    <div className={styles.friend} data-phase={phase} aria-hidden>
      <LilyPadArt />
      <span className={styles.friendFrog}><FrogSnapshot indices={{ skin: 2, hat: 35 }} width="100%" height="100%" visualOffsetY={0} /></span>
      {phase !== 'idle' && (
        <span className={styles.pin} key={sticker.id}><PondSticker id={sticker.id} size={64} tilt={-10} /></span>
      )}
    </div>
  );
}

export type Medal = { id: string; art: ReactNode; value: string; label: string };

export function MedalRow({ medals, onBeat, onDone }: {
  medals: Medal[]; onBeat: (beat: number) => void; onDone: () => void;
}) {
  const frozen = !!useReducedMotion();
  const beat = useBeats(frozen ? 'done' : 'run', [...medals.map((_, i) => 420 + i * 260), 700 + medals.length * 260], onBeat, onDone);
  return (
    <ul className={styles.medals}>
      {medals.map(({ id, art, value, label }, i) => (
        <li key={id} data-in={beat > i}>
          <span>{art}</span>
          <b>{value}</b>
          <small>{label}</small>
        </li>
      ))}
    </ul>
  );
}
