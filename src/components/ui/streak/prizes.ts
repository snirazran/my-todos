import type { QuestRewardCatalogItem } from '@/components/ui/QuestCards';
import type { PeekPrize } from '@/components/ui/win/prizePeek';
import type { QuestReward } from '@/lib/quests/types';
import type { Rarity } from '@/lib/skins/catalog';
import type {
  LoginStreakGoalTierView,
  LoginStreakReward,
  LoginStreakRewardSummary,
} from '@/lib/streak/types';

export type PrizeKind = 'flies' | 'gift' | 'outfit' | 'item' | 'shield';

export type Prize = {
  kind: PrizeKind;
  artKey: string;
  name: string;
  note: string;
  count: number;
  amount?: string;
  item?: QuestRewardCatalogItem;
  minRarity?: string;
};

export type ShelfSlot = {
  kind: PrizeKind;
  prize: Prize;
  fromDays: number | null;
};

type Catalog = Record<string, QuestRewardCatalogItem>;

export const MAX_SHELF_SLOTS = 4;

const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const OUTFIT_SAMPLE = 6;

const KIND_ORDER: PrizeKind[] = ['flies', 'gift', 'outfit', 'item', 'shield'];

const OUTFIT_NAME: Record<string, string> = {
  common: 'New outfit',
  uncommon: 'New outfit',
  rare: 'Special outfit',
  epic: 'Super outfit',
  legendary: 'Legendary outfit',
};

const isShield = (reward: LoginStreakReward) =>
  reward.type === 'SHIELD' || (reward.type as string) === 'STREAK_FREEZE';

function fliesPrize(count: number, label = String(count)): Prize {
  return {
    kind: 'flies',
    artKey: 'flies',
    name: `${label} ${label === '1' ? 'fly' : 'flies'}`,
    note: 'Spend your flies in the shop.',
    count,
    amount: label,
  };
}

function shieldPrize(count: number): Prize {
  return {
    kind: 'shield',
    artKey: 'shield',
    name: count > 1 ? `${count} Lily Pads` : 'Lily Pad',
    note: count > 1 ? 'Each Lily Pad saves a day you miss.' : 'A Lily Pad saves a day you miss.',
    count,
  };
}

function itemPrize(item: QuestRewardCatalogItem, count: number): Prize {
  const gift = item.slot === 'container';
  return {
    kind: gift ? 'gift' : 'item',
    artKey: item.id,
    name: count > 1 ? `${count}× ${item.name}` : item.name,
    note: gift ? 'There’s a surprise look inside.' : 'Something new for your frog.',
    count,
    item,
  };
}

function flyRange(reward: QuestReward, scale: (value: number) => number) {
  if (reward.amountMode === 'random') {
    const min = Math.max(1, reward.minAmount ?? 1);
    return [scale(min), scale(Math.max(min, reward.maxAmount ?? min))];
  }
  const amount = scale(reward.amount ?? 1);
  return [amount, amount];
}

function mergeByKind(prizes: Prize[]) {
  const byKind = new Map<PrizeKind, Prize>();
  for (const prize of prizes) {
    const existing = byKind.get(prize.kind);
    if (!existing) byKind.set(prize.kind, prize);
    else if (existing.artKey === prize.artKey && prize.item) {
      byKind.set(prize.kind, itemPrize(prize.item, existing.count + prize.count));
    }
  }
  return KIND_ORDER.flatMap((kind) => byKind.get(kind) ?? []);
}

export function tierPrizes(
  tier: LoginStreakGoalTierView,
  catalog: Catalog,
  isPremium: boolean,
): Prize[] {
  const scale = (value: number) =>
    (tier.payoutPercent >= 100
      ? value
      : Math.max(1, Math.round((value * tier.payoutPercent) / 100))) *
    (isPremium ? 2 : 1);
  let min = 0;
  let max = 0;
  let shields = 0;
  const prizes: Prize[] = [];
  for (const reward of tier.rewards) {
    if (reward.type === 'FLIES') {
      const [low, high] = flyRange(reward as QuestReward, scale);
      min += low;
      max += high;
      continue;
    }
    if (tier.itemsWithheld) continue;
    if (isShield(reward)) {
      shields += Math.max(1, (reward as { amount?: number }).amount ?? 1);
    } else if (reward.type === 'SKIN_ROLL') {
      prizes.push({
        kind: 'outfit',
        artKey: `outfit-${reward.minRarity}`,
        name: OUTFIT_NAME[reward.minRarity] ?? 'New outfit',
        note: 'A new look for your frog.',
        count: 1,
        minRarity: reward.minRarity,
      });
    } else {
      const questReward = reward as QuestReward;
      const item = questReward.itemId ? catalog[questReward.itemId] : undefined;
      if (item) prizes.push(itemPrize(item, Math.max(1, questReward.amount ?? 1)));
    }
  }
  if (max > 0) prizes.push(fliesPrize(max, min === max ? String(max) : `${min}-${max}`));
  if (shields > 0) prizes.push(shieldPrize(shields));
  return mergeByKind(prizes);
}

export function summaryPrizes(
  summary: LoginStreakRewardSummary,
  flies: number,
  catalog: Catalog,
): Prize[] {
  const counts = new Map<string, number>();
  for (const id of summary.grantedItemIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  const prizes: Prize[] = [];
  counts.forEach((count, id) => {
    const item = catalog[id];
    if (!item) return;
    const prize = itemPrize(item, count);
    prizes.push(
      prize.kind === 'gift' ? { ...prize, note: 'Open it in your closet.' } : prize,
    );
  });
  if (flies > 0) prizes.push(fliesPrize(flies));
  if (summary.shieldsGranted > 0) prizes.push(shieldPrize(summary.shieldsGranted));
  return mergeByKind(prizes);
}

export function shelfSlots(
  tiers: LoginStreakGoalTierView[],
  selectedDays: number,
  catalog: Catalog,
  isPremium: boolean,
): ShelfSlot[] {
  const ladder = [...tiers]
    .sort((a, b) => a.days - b.days)
    .map((tier) => ({ days: tier.days, prizes: tierPrizes(tier, catalog, isPremium) }));
  const selected = ladder.find((rung) => rung.days === selectedDays);
  const slots: ShelfSlot[] = [];
  for (const kind of KIND_ORDER) {
    const own = selected?.prizes.find((prize) => prize.kind === kind);
    if (own) {
      slots.push({ kind, prize: own, fromDays: null });
      continue;
    }
    for (const rung of ladder) {
      const prize = rung.prizes.find((entry) => entry.kind === kind);
      if (!prize) continue;
      slots.push({ kind, prize, fromDays: rung.days });
      break;
    }
  }
  if (slots.length <= MAX_SHELF_SLOTS) return slots;
  return [
    ...slots.filter((slot) => slot.fromDays === null),
    ...slots.filter((slot) => slot.fromDays !== null),
  ]
    .slice(0, MAX_SHELF_SLOTS)
    .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
}

export function outfitSample(catalog: Catalog, minRarity: string) {
  const floor = Math.max(0, RARITIES.indexOf(minRarity as Rarity));
  const items = Object.values(catalog).filter(
    (item) => item.slot !== 'container' && RARITIES.indexOf(item.rarity) >= floor,
  );
  const step = Math.max(1, Math.ceil(items.length / OUTFIT_SAMPLE));
  return items.filter((_, index) => index % step === 0).slice(0, OUTFIT_SAMPLE);
}

export function peekOf(prize: Prize, catalog: Catalog): PeekPrize | null {
  if (prize.kind === 'flies') return { kind: 'flies', amount: prize.amount ?? String(prize.count) };
  if (prize.kind === 'shield') return { kind: 'lily', amount: prize.count };
  if (prize.kind === 'outfit') {
    const minRarity = prize.minRarity ?? 'common';
    return { kind: 'mystery', rarity: minRarity as Rarity, pool: outfitSample(catalog, minRarity), name: prize.name };
  }
  return prize.item ? { kind: 'item', item: prize.item, amount: prize.count } : null;
}
