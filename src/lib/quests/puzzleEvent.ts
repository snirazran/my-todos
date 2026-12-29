import type { FurnitureItem } from '@/lib/room/furniture';
import type { Rarity, WardrobeSlot } from '@/lib/skins/catalog';
import { daysBetweenYMD, shiftYMD } from '@/lib/weekStart';
import type { PuzzleState } from './puzzle';

export type PuzzlePrize = {
  kind: 'item' | 'furniture' | 'flies';
  id?: string;
  slot?: WardrobeSlot;
  riveIndex?: number;
  amount: number;
};

export type PuzzlePicture = { id: string; look: string; custom?: boolean };

export type PuzzleEvent = {
  id: string;
  title: string;
  enabled: boolean;
  startsOn: string;
  endsOn: string | null;
  days: number;
  prizes: PuzzlePrize[];
  exclusive: boolean;
  picture: PuzzlePicture | null;
};

export type PuzzlePrizeView =
  | { kind: 'item'; id: string; name: string; amount: number; slot: WardrobeSlot; rarity: Rarity; riveIndex: number }
  | (FurnitureItem & { kind: 'furniture'; amount: number })
  | { kind: 'flies'; amount: number };

export type PuzzleEventView = Pick<PuzzleEvent, 'id' | 'title' | 'days' | 'endsOn'> & {
  picture: string | null;
  prizes: PuzzlePrizeView[];
};

export const PUZZLE_LIMITS = {
  minDays: 5,
  easyDays: 9,
  maxDays: 60,
  maxPrizes: 6,
  maxAmount: 99,
  maxFlies: 100_000,
  title: 40,
} as const;

export const GALA_OUTFIT = [
  { id: 'hat_countdown_gala', name: 'Countdown Gala Top Hat', slot: 'hat', riveIndex: 51 },
  { id: 'body_countdown_gala', name: 'Countdown Gala Tuxedo', slot: 'body', riveIndex: 66 },
  { id: 'hand_item_countdown_gala', name: 'Countdown Gala Sparkler', slot: 'hand_item', riveIndex: 52 },
] as const;

export const GALA_EVENT: PuzzleEvent = {
  id: 'countdown-gala',
  title: 'Countdown Gala',
  enabled: true,
  startsOn: '2026-12-22',
  endsOn: null,
  days: 14,
  prizes: GALA_OUTFIT.map(({ id, slot, riveIndex }) => ({ kind: 'item', id, slot, riveIndex, amount: 1 })),
  exclusive: true,
  picture: null,
};

export const GALA_VIEW: PuzzleEventView = {
  id: GALA_EVENT.id,
  title: GALA_EVENT.title,
  days: GALA_EVENT.days,
  endsOn: null,
  picture: null,
  prizes: GALA_OUTFIT.map((item) => ({ ...item, kind: 'item', amount: 1, rarity: 'legendary' })),
};

export function eventDaysLeft(event: Pick<PuzzleEvent, 'endsOn'>, today: string) {
  return event.endsOn ? Math.max(0, daysBetweenYMD(today, event.endsOn) + 1) : Infinity;
}

export function eventStatus(event: Pick<PuzzleEvent, 'enabled' | 'startsOn' | 'endsOn'>, today: string) {
  if (!eventDaysLeft(event, today)) return 'ended';
  if (!event.enabled) return 'off';
  return event.startsOn > today ? 'scheduled' : 'live';
}

export function lastJoinDay(event: Pick<PuzzleEvent, 'endsOn'>) {
  return event.endsOn && shiftYMD(event.endsOn, 1 - PUZZLE_LIMITS.minDays);
}

export function eventsOverlap(
  a: Pick<PuzzleEvent, 'startsOn' | 'endsOn'>,
  b: Pick<PuzzleEvent, 'startsOn' | 'endsOn'>,
) {
  return (!a.endsOn || b.startsOn <= a.endsOn) && (!b.endsOn || a.startsOn <= b.endsOn);
}

export function pickPuzzleEvent(events: PuzzleEvent[], state: PuzzleState, today: string): PuzzleEvent | null {
  const live = events.find((event) => eventStatus(event, today) === 'live') ?? null;
  const own = state.start ? events.find((event) => event.id === (state.eventId ?? GALA_EVENT.id)) : undefined;
  if (own && own !== live) {
    if (state.completedAt && (state.pending.length || !state.grantedAt)) return own;
    if (!live) return own.enabled && !state.completedAt && !state.dismissed ? own : null;
  }
  if (!live) return null;
  return own === live || eventDaysLeft(live, today) >= PUZZLE_LIMITS.minDays ? live : null;
}

export function puzzleLook(prizes: PuzzlePrizeView[]) {
  const look = { skin: 0, mood: 0, hat: 0, body: 0, hand_item: 0 };
  for (const prize of prizes) {
    if (prize.kind === 'item' && prize.slot !== 'container' && !look[prize.slot]) look[prize.slot] = prize.riveIndex;
  }
  return look;
}

export function lookKey({ skin, hat, body, hand_item }: ReturnType<typeof puzzleLook>) {
  return [skin, hat, body, hand_item].join('-');
}

export const GALA_LOOK = lookKey(puzzleLook(GALA_VIEW.prizes));
export const PICTURE_FILES = /^(scene|frog|piece-[0-8])$/;
export const PICTURE_ID = /^[a-f0-9]{16}$/;

export const PUZZLE_FROG_BLEED = 0.15;

export function pictureUrl(picture: string | null, file: string) {
  return picture ? `/api/puzzle-files/${picture}/${file}` : `/gala/${file}.webp?v=2`;
}

export function prizeWords(prizes: PuzzlePrizeView[]) {
  const worn = prizes.filter((prize) => prize.kind === 'item' && prize.slot !== 'container');
  const outfit = worn.length > 1 && worn.length === prizes.length;
  const noun = outfit ? 'outfit' : prizes.length === 1 ? 'prize' : 'prizes';
  const plural = noun === 'prizes';
  return {
    noun,
    Noun: noun[0].toUpperCase() + noun.slice(1),
    is: plural ? 'are' : 'is',
    where: worn.length !== prizes.length ? 'Everything has been added to your account.'
      : 'It’s waiting in your wardrobe.',
  };
}

export function prizeName(prize: PuzzlePrizeView, title: string) {
  if (prize.kind === 'flies') return `${prize.amount.toLocaleString('en-US')} flies`;
  const prefix = `${title} `;
  const name = prize.name.toLowerCase().startsWith(prefix.toLowerCase()) ? prize.name.slice(prefix.length) : prize.name;
  return prize.amount > 1 ? `${name} ×${prize.amount}` : name;
}

export function prizeList({ prizes, title }: Pick<PuzzleEventView, 'prizes' | 'title'>) {
  const names = prizes.map((prize) => prizeName(prize, title));
  const shown = names.length > 3 ? [...names.slice(0, 2), `${names.length - 2} more`] : names;
  return shown.length > 1 ? `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}` : shown[0] ?? '';
}
