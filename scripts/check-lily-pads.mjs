// Node 24. Exercise the real quote, purchase and rescue rules with an in-memory user.
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { registerHooks } from 'node:module';
import { beforeEach, test } from 'node:test';

const source = new URL('../src/', import.meta.url);
const mocks = new Map([
  ['@/lib/models/User', 'export default globalThis.padUsers'],
  ['@/lib/mongoose', 'export default async function connectMongo() {}'],
  ['@/lib/auth', 'export async function requireUserId() { return "user" }'],
  ['@/lib/analytics/server', 'export async function recordAnalyticsEvent() {}'],
  ['@/lib/quests/engine', 'export const isPremiumUser = user => !!user.premiumUntil'],
  ['@/lib/utils', 'export const getZonedToday = () => "2026-12-21"'],
  ['next/server', 'export const NextResponse = Response, NextRequest = Request'],
]);
registerHooks({
  resolve(name, context, next) {
    if (mocks.has(name)) return { url: 'data:text/javascript,' + encodeURIComponent(mocks.get(name)), shortCircuit: true };
    if (name.startsWith('@/')) name = new URL(name.slice(2) + '.ts', source).href;
    if (context.parentURL?.startsWith(source.href) && name.startsWith('.') && !name.endsWith('.ts')) name += '.ts';
    return next(name, context);
  },
});

let user, settings;
globalThis.padUsers = {
  findById() {
    return { select: () => ({ lean: async () => structuredClone(user) }) };
  },
  async updateOne(filter, update) {
    const value = path => path.split('.').reduce((obj, key) => obj?.[key], user) ?? null;
    if (Object.entries(filter).some(([path, expected]) => !isDeepStrictEqual(value(path), expected))) {
      return { modifiedCount: 0 };
    }
    user.wardrobe.flies += update.$inc['wardrobe.flies'];
    user.quests.shields = update.$set['quests.shields'];
    return { modifiedCount: 1 };
  },
};
const { default: config, SHIELD_CONFIG_VERSION } = await import('@/lib/models/ShieldConfig');
config.findOne = () => ({ lean: async () => ({ configVersion: SHIELD_CONFIG_VERSION, ...settings }) });
const { POST } = await import('@/app/api/shields/route');
const { canRescue, consumeShield, loadShieldConfig } = await import('@/lib/shields/engine');
const { lilyPadPrompt, lilyPadQuote } = await import('@/lib/shields/display');
const post = body => POST({ json: async () => body });
const single = { action: 'buy', quantity: 1, expectedCount: 0, expectedPrice: 35 };

beforeEach(() => {
  user = { _id: 'user', quests: {}, wardrobe: { flies: 100 } };
  settings = { priceFlies: 35, twoPackPriceFlies: 60, capFree: 2, capPlus: 3, rescueCooldownDays: 14, plusMonthlyGrant: 1 };
});

test('two pads cost the configured pack price, then the cap blocks further purchases', async () => {
  const response = await post({ ...single, quantity: 2, expectedPrice: 60 });
  assert.equal(response.status, 200);
  const { shields, flyBalance } = await response.json();
  assert.equal(flyBalance, 40);
  assert.equal(shields.count, 2);
  assert.equal((await post(single)).status, 409);
  assert.equal(user.wardrobe.flies, 40);
});

test('two taps on the same quote spend once', async () => {
  user.quests.shields = {
    merged: true, count: 0, rescues: {}, lastRescueDayKey: {}, grantMonth: '', offer: {},
  };
  const results = await Promise.all([post(single), post(single)]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  assert.equal(user.wardrobe.flies, 65);
  assert.equal(user.quests.shields.count, 1);
  assert.equal((await post(single)).status, 409);
});

test('invalid orders, stale prices, low funds and disabled sales never charge', async () => {
  for (const body of [{}, { ...single, quantity: 3 }, { ...single, expectedPrice: 30 }]) {
    assert.equal((await post(body)).ok, false);
  }
  user.wardrobe.flies = 34;
  assert.equal((await post(single)).ok, false);
  user.wardrobe.flies = 100;
  settings.isActive = false;
  assert.equal((await post(single)).ok, false);
  assert.equal(user.wardrobe.flies, 100);
  assert.equal(user.quests.shields, undefined);
});

test('a Plus monthly grant counts toward capacity, and zero is respected', async () => {
  user.premiumUntil = '2027-11-01';
  const { shields } = await (await post({ ...single, expectedCount: 1 })).json();
  assert.equal(shields.count, 2);
  assert.equal(shields.cap, 3);
  assert.equal(lilyPadQuote(shields, 12, 2).shortfall, 23);
  settings.plusMonthlyGrant = 0;
  assert.equal((await loadShieldConfig()).plusMonthlyGrant, 0);
});

test('restocking after an automatic save never skips the cooldown', async () => {
  await post(single);
  const rules = await loadShieldConfig();
  assert.equal(canRescue(user.quests.shields, rules, 'login', '2026-12-21'), true);
  user.quests.shields = consumeShield(user.quests.shields, 'login', '2026-12-21');
  const { shields } = await (await post(single)).json();
  assert.equal(shields.cooldowns.login, '2027-01-04');
  assert.equal(canRescue(user.quests.shields, rules, 'login', '2027-01-03'), false);
  assert.equal(canRescue(user.quests.shields, rules, 'login', '2027-01-04'), true);
});

test('optional prompts respect the milestone, stock, cooldown, and last-pad use', async () => {
  const { shields } = await (await post(single)).json();
  const empty = { ...shields, count: 0 };
  const waiting = { ...empty, cooldowns: { login: '2027-01-04' } };
  assert.equal(lilyPadPrompt(shields, 7, false), null);
  assert.equal(lilyPadPrompt(empty, 6, false), null);
  assert.equal(lilyPadPrompt(empty, 7, false), 'milestone');
  assert.equal(lilyPadPrompt(waiting, 30, false), null);
  assert.equal(lilyPadPrompt(waiting, 30, true), 'refill');
  assert.equal(lilyPadPrompt({ ...empty, isActive: false }, 7, false), null);
  assert.equal(lilyPadQuote(empty, 30, 2).saving, 10);
});
