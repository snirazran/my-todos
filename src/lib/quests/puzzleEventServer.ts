import CatalogItemModel from '@/lib/models/CatalogItem';
import PuzzleEventModel from '@/lib/models/PuzzleEvent';
import { getFurnitureCatalog } from '@/lib/room/furnitureServer';
import { getCachedCatalog, invalidateCatalogCache } from '@/lib/skins/getCatalog';
import { shiftYMD } from '@/lib/weekStart';
import {
  eventStatus,
  GALA_EVENT,
  type PuzzleEvent,
  type PuzzleEventView,
  type PuzzlePrize,
  type PuzzlePrizeView,
} from './puzzleEvent';

const CACHE_TTL_MS = 60_000;
const NO_END = '9999-12-31';
let cache: { at: number; events: PuzzleEvent[] } | null = null;

export function invalidatePuzzleEvents() {
  cache = null;
}

export async function loadPuzzleEvents(fresh = false): Promise<PuzzleEvent[]> {
  if (!fresh && cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.events;
  const saved = await PuzzleEventModel.find({})
    .select('-_id id title enabled startsOn endsOn days prizes exclusive picture')
    .sort({ startsOn: 1 })
    .lean<PuzzleEvent[]>();
  const events = saved.some((event) => event.id === GALA_EVENT.id) ? saved : [GALA_EVENT, ...saved];
  cache = { at: Date.now(), events };
  return events;
}

export async function resolvePrizes(prizes: PuzzlePrize[]): Promise<{ prizes: PuzzlePrizeView[]; ready: boolean }> {
  const [catalog, furniture] = await Promise.all([
    prizes.some((prize) => prize.kind === 'item') ? getCachedCatalog() : [],
    prizes.some((prize) => prize.kind === 'furniture') ? getFurnitureCatalog() : [],
  ]);
  const found = prizes.flatMap<PuzzlePrizeView>(({ kind, id, slot, riveIndex, amount }) => {
    if (kind === 'flies') return [{ kind, amount }];
    if (kind === 'furniture') {
      const piece = furniture.find((entry) => entry.id === id);
      return piece ? [{ ...piece, kind, amount }] : [];
    }
    const item = catalog.find((entry) => entry.id === id)
      ?? (slot && catalog.find((entry) => entry.slot === slot && entry.riveIndex === riveIndex));
    return item
      ? [{ kind, id: item.id, name: item.name, amount, slot: item.slot, rarity: item.rarity, riveIndex: item.riveIndex }]
      : [];
  });
  return { prizes: found, ready: found.length > 0 && found.length === prizes.length };
}

export function eventView(event: PuzzleEvent, prizes: PuzzlePrizeView[]): PuzzleEventView {
  const { id, title, days, endsOn, picture } = event;
  return { id, title, days, endsOn, picture: picture?.id ?? null, prizes };
}

export async function syncPuzzleLocks() {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = shiftYMD(today, -1);
  const saved = await PuzzleEventModel.find({ enabled: true, exclusive: true }).lean<PuzzleEvent[]>();
  const until = new Map<string, Date>();
  for (const event of saved) {
    if (eventStatus(event, yesterday) === 'ended') continue;
    const end = new Date(`${event.endsOn ? shiftYMD(event.endsOn, 1) : NO_END}T12:00:00Z`);
    for (const prize of event.prizes) {
      if (prize.kind !== 'item' || !prize.id) continue;
      const current = until.get(prize.id);
      if (!current || current < end) until.set(prize.id, end);
    }
  }
  await CatalogItemModel.updateMany(
    { puzzleUntil: { $ne: null }, id: { $nin: [...until.keys()] } },
    { $set: { puzzleUntil: null } },
  );
  if (until.size) {
    await CatalogItemModel.bulkWrite([...until].map(([id, puzzleUntil]) => ({
      updateOne: { filter: { id, slot: { $ne: 'container' } }, update: { $set: { puzzleUntil } } },
    })));
  }
  invalidateCatalogCache();
}
