'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Lock } from 'lucide-react';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { PondSticker } from '@/components/ui/friends/PondSticker';
import { Icon, type IconName } from '@/components/ui/Icon';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import type { FrogStampIndices } from '@/lib/frogStampEngine';
import type { Sticker } from '@/lib/friends/gifts';
import { prizeName } from '@/lib/plusPaywall';
import type { Prize } from '@/lib/plus/rewards';
import { SAVED_LOOKS_FREE, SAVED_LOOKS_PLUS } from '@/lib/skins/looks';
import { DEFAULT_SHOP_SALES } from '@/lib/skins/shopSales';
import { byId } from '@/lib/skins/catalog';
import { FREE_TAG_LIMIT, PREMIUM_TAG_LIMIT } from '@/lib/tags/limits';
import { itemFit } from './itemFit';
import { LilyPadArt } from './PondArt';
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

export const wearTime = 1500;
export const touchdown = .69;
export type LaunchSpot = { x: number; y: number; hang: number; scale: number };

export function FlyingItem({ item, from, landed, children }: {
  item: { slot: string; riveIndex: number }; from: LaunchSpot; landed: boolean; children?: ReactNode;
}) {
  return (
    <span className={styles.flying} data-slot={item.slot} data-landed={landed} aria-hidden style={{
      ...itemFit(item), '--from-x': `${from.x}cqw`, '--from-y': `${from.y}cqw`, '--hang-y': `${from.hang}cqw`, '--from-scale': from.scale,
      animationDuration: `${wearTime}ms`,
    } as CSSProperties}>
      {children ?? <ItemArt item={item} />}
    </span>
  );
}

export function SideGift({ from, children }: { from: LaunchSpot; children: ReactNode }) {
  return (
    <>
      <LilyPadArt className={styles.sidePad} />
      <span className={styles.flying} data-slot="gift" aria-hidden style={{
        '--land-x': '84cqw', '--land-y': '40cqw', '--art-size': '25cqw', '--from-x': `${from.x}cqw`, '--from-y': `${from.y}cqw`,
        '--hang-y': `${from.hang}cqw`, '--from-scale': from.scale, animationDuration: `${wearTime}ms`,
      } as CSSProperties}>
        {children}
      </span>
    </>
  );
}

export function PrizeName({ lane, children }: { lane: 'free' | 'plus'; children: ReactNode }) {
  return (
    <b className={styles.name} data-lane={lane}>
      {lane === 'plus' && <Icon name="frogPlus" size={34} className={styles.plusMark} label="Plus" />}{children}
    </b>
  );
}

type PadPrize = { art: ReactNode; name: string; shown: boolean };

function PadRow({ prizes, still }: { prizes: PadPrize[]; still?: boolean }) {
  return (
    <ul className={styles.padRow} data-still={still || undefined} aria-live="polite">
      {prizes.map(({ art, name, shown }, i) => (
        <li key={i} data-shown={shown} aria-hidden={!shown}>
          <span className={styles.pad}>
            <LilyPadArt />
            <span className={styles.padArt}>{art}</span>
          </span>
          <PrizeName lane="plus">{name}</PrizeName>
        </li>
      ))}
    </ul>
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
  const gap = 1000 / (total - free);
  const added = useBeats(phase, Array.from({ length: total - free }, (_, i) => 120 + i * gap),
    (step) => onBeat(free + step, step), onDone);
  const count = free + added;
  const tryable = phase === 'done' && !!(board.pieces || board.looks);
  return (
    <div className={styles.board} data-board={id} data-plus={added > 0}>
      <div className={styles.boardHead}>
        <Icon name={board.icon} size={24} />
        <b>{board.title}</b>
        <span className={styles.count} aria-live="off">
          {added > 0 ? <Icon name="frogPlus" size={34} className={styles.plusMark} label="Plus" /> : <small>Free</small>}{count}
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
        {trade ? <span className={styles.noAds}><Icon name="frogPlus" size={34} className={styles.plusMark} />No ads</span> : (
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
  const beat = useBeats(phase, sale ? [180, 1000, 1000 + wearTime] : [90, 560, 560 + wearTime], onBeat, onDone);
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
        <FlyingItem item={item} from={{ x: 80.5, y: 1, hang: -6, scale: .86 }} landed={phase === 'done'} />
      )}
    </>
  );
}

const samplePrizes: Prize[] = [
  { reward: { type: 'BOX', itemId: 'gift_box_legendary', amount: 1 }, item: { ...byId.gift_box_legendary, slot: 'container' } },
];

export function leapHaul(prizes: Prize[]) {
  return (prizes.length ? prizes : samplePrizes).slice(0, 3);
}

export function LeapGifts({ prizes, phase, onBeat, onDone }: {
  prizes: Prize[];
  phase: Phase;
  onBeat: (beat: number) => void;
  onDone: () => void;
}) {
  const [fresh] = useState(phase !== 'done');
  const shown = leapHaul(prizes);
  const beat = useBeats(phase, [...shown.map((_, i) => 120 + i * 460), 700 + shown.length * 460], onBeat, onDone);
  return (
    <PadRow still={!fresh} prizes={shown.map((prize, i) => ({
      name: prizeName(prize), shown: beat > i, art: prize.item?.slot === 'container' ? (
        <span className={styles.padGift}><GiftRive color={prize.item.riveIndex} className="size-full" paused /></span>
      ) : <span className={styles.padPrize} data-flies={prize.reward.type === 'FLIES' || undefined}><PrizeArt live prize={prize} className="size-full" /></span>,
    }))} />
  );
}

export function StickerPin({ sticker, from, phase, onBeat, onDone }: {
  sticker: Sticker;
  from: number;
  phase: Phase;
  onBeat: (beat: number) => void;
  onDone: () => void;
}) {
  useBeats(phase, [40, 640, 860], onBeat, onDone);
  if (phase === 'idle') return null;
  return (
    <span className={styles.pin} key={sticker.id} data-fly={phase === 'run' || undefined}
      style={{ '--from': from } as CSSProperties} aria-hidden>
      <PondSticker id={sticker.id} size={110} tilt={8} />
    </span>
  );
}

export type Perk = { id: string; art: ReactNode; value: string; label: string };

export function PerkBoard({ perks, onReady }: { perks: Perk[]; onReady: () => void }) {
  const frozen = !!useReducedMotion();
  useBeats(frozen ? 'done' : 'run', [420], () => undefined, onReady);
  return (
    <div className={styles.board} data-board="perks">
      <ul className={styles.perks}>
        {perks.map(({ id, art, value, label }) => (
          <li key={id}><span>{art}</span><b>{value}</b><small>{label}</small></li>
        ))}
      </ul>
    </div>
  );
}
