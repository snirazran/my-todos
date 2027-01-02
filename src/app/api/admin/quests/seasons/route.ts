import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUserId as requireUserId } from '@/lib/adminAuth';
import connectMongo from '@/lib/mongoose';
import QuestSeasonModel from '@/lib/models/QuestSeason';
import CatalogItemModel from '@/lib/models/CatalogItem';
import { loadSeasonTemplate, normalizeSeasonFocus, seasonToAdminView } from '@/lib/quests/seasons';
import { paletteFromSeedHex, readSeasonSeed } from '@/lib/quests/seasonPaletteServer';
import { SEASON_PALETTE_VERSION } from '@/lib/seasonPaletteCore';
import {
  ensureSeasonCalendar,
  ensureSeasonForMonth,
  pickSeasonSkins,
  restampUpcomingSeason,
} from '@/lib/quests/seasonProvision';
import {
  normalizeSeasonSkinIds,
  SEASON_ITEM_LIMITS,
  SEASON_SKIN_POOL_SLOTS,
  SEASON_SKIN_SLOTS,
  type SeasonSkinSlot,
} from '@/lib/quests/seasonLadder';
import {
  isSeasonMonthKey,
  SEASON_PLAN_AHEAD_MONTHS,
  seasonMonthKey,
  shiftSeasonMonth,
} from '@/lib/quests/seasonCalendar';
import { getCachedCatalog, invalidateCatalogCache } from '@/lib/skins/getCatalog';

export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });

const SLOT_KEYS = new Set<string>(SEASON_SKIN_SLOTS.map((slot) => slot.key));

async function calendarPayload() {
  const [seasons, template, catalog] = await Promise.all([
    QuestSeasonModel.find({}).sort({ startsAt: -1 }).lean(),
    loadSeasonTemplate(),
    getCachedCatalog(),
  ]);
  return {
    seasons: seasons.map(seasonToAdminView),
    template,
    itemMonths: Object.fromEntries(
      catalog.flatMap((item) => (item.seasonMonth ? [[item.id, item.seasonMonth]] : [])),
    ),
    now: new Date().toISOString(),
  };
}

export async function GET() {
  try {
    await requireUserId();
  } catch {
    return json({ error: 'Unauthorized' }, 401);
  }
  try {
    await connectMongo();
    await ensureSeasonCalendar();
    return json(await calendarPayload());
  } catch (error) {
    console.error('Failed to load seasons:', error);
    return json({ error: 'Failed to load seasons' }, 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireUserId();
  } catch {
    return json({ error: 'Unauthorized' }, 401);
  }
  try {
    const body = await req.json();
    const action = String(body?.action ?? '');
    await connectMongo();

    if (action === 'plan') {
      const monthKey = body?.monthKey;
      const thisMonth = seasonMonthKey(new Date());
      const limit = shiftSeasonMonth(thisMonth, SEASON_PLAN_AHEAD_MONTHS);
      if (!isSeasonMonthKey(monthKey) || monthKey < thisMonth || monthKey > limit) {
        return json({ error: 'Pick a month within the planning window' }, 400);
      }
      const season = await ensureSeasonForMonth(monthKey);
      if (!season) {
        return json({ error: 'A hand-dated season already covers that month' }, 409);
      }
      return json(await calendarPayload());
    }

    const seasonId = typeof body?.id === 'string' ? body.id.trim() : '';
    const season = seasonId ? await QuestSeasonModel.findOne({ seasonId }) : null;
    if (!season) return json({ error: 'Season not found' }, 404);

    if (action === 'rename') {
      const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 60) : '';
      if (!name) return json({ error: 'Season name is required' }, 400);
      season.set({ name });
      await season.save();
      return json(await calendarPayload());
    }

    if (action === 'setFocus') {
      season.set({ focus: normalizeSeasonFocus(body?.focus) });
      await season.save();
      return json(await calendarPayload());
    }

    if (action === 'setColor') {
      const seed = readSeasonSeed(body?.seed);
      if (!seed) return json({ error: 'Pick a colour' }, 400);
      season.set({
        paletteSeed: seed,
        palette: paletteFromSeedHex(seed),
        paletteVersion: SEASON_PALETTE_VERSION,
      });
      await season.save();
      return json(await calendarPayload());
    }

    if (action === 'setHero') {
      const itemId = typeof body?.itemId === 'string' ? body.itemId : '';
      if (!itemId) return json({ error: 'Pick an item' }, 400);
      await restampUpcomingSeason(season.seasonId, { heroItemId: itemId, allowLive: true });
      return json(await calendarPayload());
    }

    if (action === 'setItems') {
      const monthKey = season.monthKey;
      if (!monthKey) return json({ error: 'Only monthly seasons have their own items' }, 400);
      if (season.endsAt.getTime() <= Date.now()) {
        return json({ error: 'This season has ended. Its prizes are locked.' }, 400);
      }
      const itemIds: string[] = Array.isArray(body?.itemIds)
        ? Array.from(new Set(body.itemIds.filter((id: unknown): id is string => typeof id === 'string')))
        : [];
      const { min, max } = SEASON_ITEM_LIMITS;
      if (itemIds.length > 0 && (itemIds.length < min || itemIds.length > max)) {
        return json({ error: `Pick between ${min} and ${max} items` }, 400);
      }
      const byId = new Map((await getCachedCatalog()).map((item) => [item.id, item]));
      for (const id of itemIds) {
        const item = byId.get(id);
        if (!item || !SEASON_SKIN_POOL_SLOTS.includes(item.slot)) {
          return json({ error: 'One of the items is not in the catalog' }, 400);
        }
        if (item.seasonMonth && item.seasonMonth !== monthKey && item.seasonMonth >= seasonMonthKey(new Date())) {
          return json({ error: `${item.name} already belongs to another season` }, 409);
        }
      }
      await CatalogItemModel.updateMany(
        { seasonMonth: monthKey, id: { $nin: itemIds }, hidden: { $ne: true } },
        { $set: { seasonMonth: null } },
      );
      await CatalogItemModel.updateMany({ id: { $in: itemIds } }, { $set: { seasonMonth: monthKey } });
      invalidateCatalogCache();
      await restampUpcomingSeason(season.seasonId, { allowLive: true });
      return json(await calendarPayload());
    }

    if (action === 'reroll') {
      if (!season.monthKey) {
        return json({ error: 'Only monthly seasons roll their skins' }, 400);
      }
      const slot = body?.slot;
      if (slot !== undefined && !SLOT_KEYS.has(slot)) {
        return json({ error: 'Unknown skin rung' }, 400);
      }
      const skinIds = await pickSeasonSkins({
        monthKey: season.monthKey,
        template: await loadSeasonTemplate(),
        keep: normalizeSeasonSkinIds(season.skinIds),
        slots: slot ? [slot as SeasonSkinSlot] : undefined,
        excludeSeasonId: season.seasonId,
      });
      await restampUpcomingSeason(season.seasonId, { skinIds, allowLive: true });
      return json(await calendarPayload());
    }

    if (action === 'restamp') {
      const current = normalizeSeasonSkinIds(season.skinIds);
      const missing = SEASON_SKIN_SLOTS.filter((slot) => !current[slot.key]).map((slot) => slot.key);
      const skinIds =
        season.monthKey && missing.length > 0
          ? await pickSeasonSkins({
              monthKey: season.monthKey,
              template: await loadSeasonTemplate(),
              keep: current,
              slots: missing,
              excludeSeasonId: season.seasonId,
            })
          : current;
      await restampUpcomingSeason(season.seasonId, { skinIds, allowLive: true });
      return json(await calendarPayload());
    }

    if (action === 'setSkin') {
      const slot = body?.slot;
      const itemId = typeof body?.itemId === 'string' ? body.itemId : '';
      if (!SLOT_KEYS.has(slot)) return json({ error: 'Unknown skin rung' }, 400);
      const template = await loadSeasonTemplate();
      const item = (await getCachedCatalog()).find((entry) => entry.id === itemId);
      if (!item) return json({ error: 'That item is not in the catalog' }, 400);
      const skinIds = {
        ...normalizeSeasonSkinIds(season.skinIds),
        [slot]: itemId,
      };
      await restampUpcomingSeason(season.seasonId, { skinIds, allowLive: true });
      return json(await calendarPayload());
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (error) {
    return json(
      { error: error instanceof Error ? error.message : 'Season update failed' },
      400,
    );
  }
}
