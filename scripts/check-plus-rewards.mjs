// Node 24, offline. Resolve the same aliases as the app without loading a server.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

const source = new URL('../src/', import.meta.url);
registerHooks({
  resolve(name, context, next) {
    if (name.startsWith('@/')) name = new URL(name.slice(2), source).href;
    if ((name.startsWith('file:') || (context.parentURL?.startsWith(source.href) && name.startsWith('.'))) &&
        !/\.(ts|js|mjs)$/.test(name)) name += '.ts';
    return next(name, context);
  },
});

const { seasonThumbnail, seasonFocus, unclaimedPlusPrizes, leapFocus, nextPreviewPrize } = await import('@/lib/plus/rewards');
const { reachableSeasonTier, SEASON_PASS_DEFAULTS } = await import('@/lib/quests/seasonLadder');
const { getPlusContext, focusedOffer, prizeName } = await import('@/lib/plusPaywall');
const { LEAP_LAB_SCENARIOS } = await import('@/lib/leap/labScenarios');

const catalog = {
  hat: { slot: 'hat', name: 'Crown', riveIndex: 1 },
  scarf: { slot: 'body', name: 'Scarf', riveIndex: 2 },
  box: { slot: 'container', name: 'Rare Gift', riveIndex: 1 },
};
const hat = { type: 'ITEM', itemId: 'hat' };
const scarf = { type: 'ITEM', itemId: 'scarf' };
const box = { type: 'BOX', itemId: 'box' };
const flies = { type: 'FLIES', amount: 20 };
const season = {
  name: 'Winter', tier: 2, tierCount: 3, reachableTier: 3, ended: false,
  claimedPlusTiers: [1], claimableFreeTiers: [], claimablePlusTiers: [],
  rewardsByTier: [[flies], [hat, box], [scarf]].map((premiumRewards, i) =>
    ({ tier: i + 1, premiumRewards, freeRewards: [flies] })),
};
const copy = (placement, focus) => focusedOffer(getPlusContext(placement, 'Pip'), placement, focus);

test('two prizes on one reached tier, excluding claimed and future rewards', () => {
  assert.deepEqual(unclaimedPlusPrizes(season).map(p => p.reward), [hat, box]);
  const focus = seasonFocus(season, catalog, { tier: 2, reward: box });
  assert.equal(focus.ready, 2);
  assert.equal(focus.reached, true);
  assert.deepEqual(focus.prizes.map(prizeName), ['Rare Gift', 'Crown']);
  assert.equal(copy('season_plus_track', focus).headline, 'Unlock 2 rewards');
  assert.equal(copy('settings_menu', focus).headline, getPlusContext('settings_menu', 'Pip').headline);
});

test('future selection stays first without inflating the ready count', () => {
  const focus = seasonFocus(season, catalog, { tier: 3, reward: { ...scarf } });
  assert.deepEqual(focus.prizes.map(prizeName), ['Scarf', 'Crown', 'Rare Gift']);
  assert.equal(focus.ready, 2);
  assert.equal(focus.reached, false);
  assert.match(copy('season_plus_track', focus).headline, /Reach tier 3/);
  const noneReady = seasonFocus({ ...season, claimedPlusTiers: [1, 2] }, {});
  assert.equal(noneReady.ready, 0);
  assert.doesNotMatch(copy('season_plus_track', noneReady).sub, /upgrade|waiting/);
  assert.equal(prizeName(noneReady.prizes[0]), 'Item');
});

test('Today prioritizes the claimable lane, then the next visible outfit', () => {
  assert.equal(seasonThumbnail({ ...season, claimableFreeTiers: [2] }, catalog).reward, flies);
  assert.equal(seasonThumbnail({ ...season, claimablePlusTiers: [2] }, catalog).item.name, 'Crown');
  assert.equal(seasonThumbnail(season, catalog).item.name, 'Scarf');
  assert.equal(seasonThumbnail({ ...season, tier: 3 }, catalog), undefined);
  assert.equal(seasonThumbnail(null, catalog), undefined);
});

test('preview skips owned and previously claimed pieces, respects catalog and tier limits', () => {
  assert.equal(nextPreviewPrize(season, catalog, {}).reached, true);
  const future = nextPreviewPrize(season, catalog, { hat: 1 });
  assert.equal(future.tier, 3);
  assert.equal(future.reached, false);
  assert.equal(future.item.name, 'Scarf');
  assert.equal(nextPreviewPrize(season, {}, {}), undefined);
  assert.equal(nextPreviewPrize({ ...season, claimedPlusTiers: [1, 2] }, catalog, { scarf: 1 }), undefined);
  assert.equal(nextPreviewPrize({ ...season, reachableTier: 2 }, catalog, { hat: 1, box: 1 }), undefined);
  assert.equal(nextPreviewPrize({ ...season, tierCount: 2 }, catalog, { hat: 1, box: 1 }), undefined);
  assert.equal(nextPreviewPrize(season, catalog, { hat: 1, scarf: 1 }).item.name, 'Rare Gift');
});

test('local midnight is exclusive, daily caps and climb vs claim grace are respected', () => {
  const config = { ...SEASON_PASS_DEFAULTS, stepsPerTier: 2, graceHours: 24, graceMode: 'claim' };
  const state = { steps: 3, stepsToday: 1 };
  const now = new Date('2026-03-08T06:00:00Z');
  const end = new Date('2026-03-09T04:00:00Z');
  const max = (cfg, zone) => reachableSeasonTier(state, cfg, end, now, zone);
  assert.equal(max(config, 'America/New_York'), 1);
  assert.equal(max(config, 'UTC'), 2);
  assert.equal(max({ ...config, graceMode: 'climb' }, 'America/New_York'), 2);
  const frozen = { ...season, claimedPlusTiers: [1, 2], ended: true, reachableTier: 2 };
  assert.equal(seasonFocus(frozen, catalog), undefined);
  assert.equal(seasonFocus({ ...frozen, reachableTier: 3 }, catalog).tier, 3);
});

test('Leap distinguishes a goal, a landed gift, another league, and a collected gift', () => {
  const view = id => LEAP_LAB_SCENARIOS.find(entry => entry.id === id).view;
  const current = view('bronze-mid');
  const focus = leapFocus(current);
  assert.equal(focus.landed, false);
  assert.equal(focus.target, current.week.leap.target);
  assert.equal(focus.days, current.week.leap.minDays);
  assert.equal(focus.prizes.length, current.week.chest.plusRewards.length);
  assert.match(copy('leap_leagues', focus).sub, /habits across/);
  const landed = leapFocus(view('chest-opened-free'));
  assert.equal(landed.landed, true);
  assert.match(copy('leap_leagues', landed).sub, /collect/);
  const other = leapFocus(current, current.league + 1);
  assert.equal(other.current, false);
  assert.equal(other.target, 0);
  assert.equal(leapFocus(view('diamond')), undefined);
  assert.equal(leapFocus(null), undefined);
});

test('personalized copy keeps purchases separate from access and preview separate from trials', () => {
  const shop = getPlusContext('shop_plus_slot');
  assert.match(focusedOffer(shop, 'shop_plus_slot', undefined, 'Crown').sub, /flies/);
  assert.match(copy('shop_plus_slot', { kind: 'room', name: 'Bed' }).sub, /flies/);
  assert.match(getPlusContext('plus_preview_ended').accent, /Nothing was charged/);
  assert.match(getPlusContext('onboarding', 'Pip').headline, /Pip/);
  assert.doesNotMatch(JSON.stringify(getPlusContext('onboarding', 'Pip')), /coach|one-time/i);
});

test('preview projects today without writing, tolerates completed sets, missing catalog and no season', async () => {
  const now = new Date('2026-12-20T15:00:00Z');
  const models = {
    season: { name: 'Winter', seasonId: 'winter', seasonSet: { ids: ['hat', 'scarf'] },
      endsAt: new Date('2026-12-21T00:00:00Z'), graceMode: 'claim', tierCount: 3,
      tierRewards: season.rewardsByTier },
    items: Object.entries(catalog).map(([id, item]) => ({ ...item, id })),
  };
  // Only the two read operations are available to the real projection.
  const mocks = {
    '@/lib/models/QuestSeason': 'export default {findOne:()=>({sort:()=>({lean:()=>globalThis.mockPass.season})})}',
    '@/lib/models/CatalogItem': 'export default {find:()=>({lean:()=>globalThis.mockPass.items})}',
    '@/lib/models/User': 'export default {}',
    '@/lib/models/QuestSeasonTemplate': 'export default {}; export const SEASON_TEMPLATE_CONFIG_ID = 1',
    '@/lib/quests/seasonPaletteServer': 'export const ensureSeasonPalette = null',
    '@/lib/seasonPaletteCore': 'export const SEASON_PALETTE_VERSION = 1, readSeasonPalette = null',
  };
  const hook = registerHooks({
    resolve(name, context, next) {
      return mocks[name] ? { url: 'data:text/javascript,' + encodeURIComponent(mocks[name]), shortCircuit: true }
        : next(name, context);
    },
  });
  globalThis.mockPass = models;
  try {
    const { loadPreviewSeason } = await import('@/lib/quests/seasonSets');
    const user = {
      wardrobe: { inventory: {}, flyDaily: { date: '2026-12-20', taskIds: ['a', 'b', 'c'] } },
      quests: { seasons: { winter: { steps: 1, claimedPlusTiers: [1] } } },
    };
    const read = () => loadPreviewSeason(user, 'UTC', now);
    const result = await read();
    assert.equal(result.nextPrize.item.name, 'Crown');
    assert.equal(result.nextPrize.reached, true);
    assert.equal(user.quests.seasons.winter.steps, 1);
    user.wardrobe.inventory = { hat: 1, scarf: 1, box: 1 };
    assert.deepEqual((await read()).seasonSet, { name: 'Winter', total: 2, have: 2 });
    assert.equal((await read()).nextPrize, undefined);
    models.items = [];
    user.wardrobe.inventory = {};
    assert.equal((await read()).nextPrize, undefined);
    models.season = null;
    assert.deepEqual(await read(), { seasonSet: null });
  } finally {
    delete globalThis.mockPass;
    hook.deregister();
  }
});

test('Plus outfit recap records the actual drops, keeps copy counts and only shows known, owned pieces', async () => {
  const startedAt = '2026-12-14T09:00:00.000Z';
  const inventory = { hat: 1, scarf: 2, purchase: 1, traded: 0, missing: 1 };
  const items = {
    hat: { ...catalog.hat, id: 'hat', rarity: 'legendary' },
    scarf: { ...catalog.scarf, id: 'scarf', rarity: 'rare' },
    box: { ...catalog.box, id: 'box', rarity: 'epic' },
    common: { rarity: 'common', slot: 'body' },
    purchase: { ...catalog.hat, id: 'purchase', rarity: 'rare' },
    traded: { ...catalog.hat, id: 'traded', rarity: 'rare' },
  };
  const mocks = {
    '@/lib/models/User': 'export default { updateOne: (_, update) => globalThis.mockRecap.writes.push(update) }',
    '@/lib/models/CatalogItem': 'export default { find: query => ({lean: () => globalThis.mockRecap.find(query)}) }',
    '@/lib/skins/getCatalog': 'export const getCachedCatalog = async () => globalThis.mockRecap.items, buildById = items => items',
  };
  const hook = registerHooks({
    resolve(name, context, next) {
      return mocks[name] ? { url: 'data:text/javascript,' + encodeURIComponent(mocks[name]), shortCircuit: true }
        : next(name, context);
    },
  });
  const model = globalThis.mockRecap = {
    items, writes: [],
    find: query => Object.values(items).filter(item => query.id.$in.includes(item.id)),
  };
  try {
    const { readPlusEarned, loadPreviewOutfits, rareOutfitIds, recordPlusEarned, isRareOutfit } =
      await import('@/lib/plus/earned');
    const rareItemIds = await rareOutfitIds(['hat', 'box', 'scarf', 'common', 'scarf', 'traded', 'absent']);
    assert.deepEqual(rareItemIds, ['hat', 'scarf', 'scarf', 'traded']);
    assert.equal(isRareOutfit({ kind: 'furniture', rarity: 'rare' }), false);
    assert.equal(isRareOutfit({ kind: 'background', rarity: 'legendary' }), false);
    await recordPlusEarned('fixture', { flies: 18, rareItemIds });
    const update = model.writes[0];
    assert.deepEqual(update.$inc, { 'plusEarned.flies': 18, 'plusEarned.rareItems': 4 });
    assert.deepEqual(update.$push['plusEarned.rareItemIds'].$each, rareItemIds);
    assert.ok(update.$push['plusEarned.rareItemIds'].$slice < 0);
    await recordPlusEarned('fixture', { flies: 8 });
    assert.equal(model.writes[1].$push, undefined);

    const old = { since: 'preview:' + startedAt, rareItems: 5, flies: 18 };
    const earned = readPlusEarned({ ...old, rareItemIds: [...rareItemIds, 'missing'] });
    const read = (data = earned, when = startedAt) => loadPreviewOutfits(data, when, inventory);
    assert.deepEqual((await read()).map(item => item.id), ['scarf', 'hat']);
    assert.deepEqual(await read(readPlusEarned(old)), []);
    assert.deepEqual(await read(earned, 'another-preview'), []);
    assert.deepEqual(await read({ ...earned, since: 'paid' }), []);
    assert.deepEqual(await read(readPlusEarned({ ...old, rareItemIds: [null, '', 42] })), []);
    model.find = () => { throw new Error('catalog unavailable'); };
    assert.deepEqual(await read(), []);
    assert.equal(earned.rareItems, 5);
  } finally {
    hook.deregister();
    delete globalThis.mockRecap;
  }
});
