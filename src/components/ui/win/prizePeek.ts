import { create } from 'zustand';
import type { BonusReward } from '@/lib/leap/types';
import type { Rarity } from '@/lib/skins/catalog';

export type PeekItem = {
  id: string;
  name: string;
  slot: string;
  riveIndex: number;
  rarity: Rarity;
  imageUrl?: string;
  kind?: 'item' | 'background' | 'furniture';
};

export type PeekPrize =
  | { kind: 'flies'; amount: string }
  | { kind: 'lily'; amount: number }
  | { kind: 'item'; item: PeekItem; amount: number }
  | { kind: 'mystery'; rarity: Rarity; pool: PeekItem[]; name?: string };

export type PeekStatus = 'win' | 'plus' | 'ready' | 'won' | 'missed';

export type PeekEntry = {
  prize: PeekPrize;
  source?: object;
  status: PeekStatus;
  how: string;
  tag?: string;
  plus?: boolean;
  progress?: { have: number; total: number };
  action?: { label: string; run: () => void };
  upgrade?: { title: string; sub?: string; run: () => void };
};

export type PeekRequest = {
  entries: PeekEntry[];
  pick?: object;
  from?: Element | null;
};

export type PeekCatalog = Record<string, Omit<PeekItem, 'id' | 'kind'> & { id?: string }>;

type Store = {
  request: (PeekRequest & { key: number }) | null;
  open: (request: PeekRequest) => void;
  close: () => void;
};

const tiles = new WeakMap<object, Element>();

export const peekTile = (...sources: object[]) => (node: Element | null) => {
  for (const source of sources) {
    if (node) tiles.set(source, node);
    else tiles.delete(source);
  }
};
export const peekTileOf = (source: object | undefined) => (source ? tiles.get(source) ?? null : null);

let opened = 0;

export const usePrizePeek = create<Store>((set) => ({
  request: null,
  open: (request) => {
    const { entries, pick } = request;
    if (!entries.length || (pick && !entries.some((entry) => entry.source === pick))) return;
    opened += 1;
    set({ request: { ...request, key: opened } });
  },
  close: () => set({ request: null }),
}));

export const openPrizePeek = (request: PeekRequest) => usePrizePeek.getState().open(request);
export const closePrizePeek = () => usePrizePeek.getState().close();

function flyCount(reward: BonusReward) {
  const range = reward as { amountMode?: string; amount?: number; minAmount?: number; maxAmount?: number };
  if (range.amountMode !== 'random') return String(Math.max(0, range.amount ?? 0));
  const min = Math.max(1, range.minAmount ?? 1);
  const max = Math.max(min, range.maxAmount ?? min);
  return min === max ? String(max) : `${min}-${max}`;
}

export function peekPrize(reward: BonusReward, catalog: PeekCatalog, pool: PeekItem[] = []): PeekPrize | null {
  const amount = Math.max(1, Math.floor(reward.amount ?? 1));
  if (reward.type === 'FLIES') return { kind: 'flies', amount: flyCount(reward) };
  if (reward.type === 'SHIELD') return { kind: 'lily', amount };
  if (reward.type === 'RARITY_ITEM') return { kind: 'mystery', rarity: reward.rarity, pool };
  const id = reward.itemId ?? reward.backgroundId;
  const item = id ? catalog[id] : undefined;
  return id && item ? { kind: 'item', item: { ...item, id }, amount } : null;
}

export function prizeWord(prize: PeekPrize) {
  if (prize.kind === 'flies') return prize.amount === '1' ? 'it' : 'them';
  return prize.kind !== 'mystery' && (prize.amount ?? 1) > 1 ? 'them' : 'it';
}

export function peekEntries(
  rewards: BonusReward[],
  catalog: PeekCatalog,
  about: (prize: PeekPrize, word: string) => Omit<PeekEntry, 'prize'>,
  pool?: (reward: BonusReward) => PeekItem[],
): PeekEntry[] {
  return rewards.flatMap((reward) => {
    const prize = peekPrize(reward, catalog, pool?.(reward));
    return prize ? [{ prize, source: reward, ...about(prize, prizeWord(prize)) }] : [];
  });
}
