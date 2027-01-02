// Node 24. Exercise the routes and delivery store without a database or store account.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

const source = new URL('../src/', import.meta.url);
const mocks = new Map([
  ['next/server', 'export const NextResponse = Response, NextRequest = Request'],
  ['@/lib/auth', 'export const requireAuth = () => ({uid:"user"}), requireUserId = () => "user"'],
  ['@/lib/adminAuth', 'export const requireAdminUserId = () => "admin"'],
  ['@/lib/firebaseAdmin', 'export const getAdminStorage = () => {}'],
  ['@/lib/mongoose', 'export default async function connectMongo() {}'],
  ['@/lib/analytics/server', 'export const recordAnalyticsEvent = () => {}'],
  ['@/lib/campaigns/offerCatalog', 'export const resolveOffers = async (campaigns) => campaigns.map(() => [])'],
  ['@/lib/models/CampaignUserState', 'export default globalThis.campaignHistory'],
  ['@/lib/models/WeeklyInsight', 'export default { findOne: () => ({ lean: () => null }) }'],
  ['@/lib/insights/server', 'export const reportContext = () => ({isPlus:true, range:globalThis.range}), readReport = () => ({summary:{planned:3, activeDays:1}})'],
  ['@/lib/aiBudget', 'export const byteLength = () => 0, paidCall = () => { throw Error("Unexpected generation") }'],
  ['@/lib/popupGate', 'export const holdAutoPopups = () => {}, releaseAutoPopups = () => {}, isScreenBusy = () => true'],
]);
registerHooks({
  resolve(name, context, next) {
    if (mocks.has(name)) return { url: 'data:text/javascript,' + encodeURIComponent(mocks.get(name)), shortCircuit: true };
    if (name.startsWith('@/')) name = new URL(name.slice(2) + '.ts', source).href;
    if (context.parentURL?.startsWith(source.href) && name.startsWith('.') && !name.endsWith('.ts')) name += '.ts';
    return next(name, context);
  },
});

let history;
globalThis.campaignHistory = {
  findOne: () => ({ lean: () => history }),
  updateOne: async (_, update) => { history = { ...history, ...update.$set }; },
};
const { default: Campaign } = await import('@/lib/models/Campaign');
Campaign.exists = async () => false;
Campaign.create = async (doc) => {
  const model = new Campaign(doc);
  await model.validate();
  return model.toObject();
};
const { POST: save } = await import('@/app/api/admin/campaigns/route');
const { POST: record } = await import('@/app/api/campaigns/event/route');
const { GET: weekly } = await import('@/app/api/insights/weekly/route');
const { reportRange } = await import('@/lib/insights/report');
const { useCampaignStore } = await import('@/lib/campaigns/orchestrator');
const { toCampaignPayload } = await import('@/lib/campaigns/eligibility');
const { createElement } = await import('@/lib/campaigns/types');
const { CAMPAIGN_STARTERS } = await import('@/components/ui/admin/campaigns/starters');

async function saveTest(fields) {
  const response = await save({ json: async () => ({ status: 'test', template: 'canvas', ...fields }) });
  const body = await response.json();
  assert.equal(response.status, 200, body.error);
  return body.item;
}

async function impression(week) {
  const response = await record({ json: async () => ({ event: 'impression', campaignId: 'recap', week }) });
  assert.equal(response.status, 200);
}

test('weekly readiness → impression → next session respects the local week, independent of prompt version', async () => {
  const campaign = await saveTest({
    name: 'Recap', triggers: [{ event: 'weekly_ready' }],
    caps: { perUser: 0, suppressAfterDismissals: 0, deviceGapHours: 0 },
  });
  function selected(week) {
    const store = useCampaignStore.getState();
    store.startNewSession();
    store.setCampaigns([toCampaignPayload(campaign, history)]);
    store.emit('weekly_ready', { week });
    // The screen is busy so a selected popup is queued without starting any timers.
    return useCampaignStore.getState().pending;
  }
  for (const start of [0, 1]) {
    history = undefined;
    globalThis.range = reportRange('2027-01-04', start, 7);
    const response = await weekly({ nextUrl: new URL('https://example.test/?timezone=UTC') });
    const { ready, weekKey } = await response.json();
    assert.equal(ready, true);
    const first = selected(weekKey);
    assert.equal(first?.id, campaign.id);
    await impression(first.lastWeek);
    assert.equal(history.lastWeek, weekKey);
    assert.equal(selected(weekKey), null);
    assert.equal(selected(globalThis.range.from + '-v999'), null);
    assert.equal(selected(reportRange('2027-01-11', start, 7).from + '-v5')?.id, campaign.id);
  }
});

test('legacy weeks still persist and invalid or missing keys cannot overwrite them', async () => {
  history = undefined;
  await impression('2026-W51-v4');
  for (const invalid of [undefined, null, 12, '2026-02-30-v5', '2026-W54-v1', 'arbitrary-v1']) {
    await impression(invalid);
    assert.equal(history.lastWeek, '2026-W51-v4');
  }
});

test('admin save preserves the connection actions, filters and zero-valued limits', async () => {
  for (const connection of ['calendar', 'google', 'apple', 'claude']) {
    const action = ['google', 'apple'].includes(connection) ? 'open_' + connection + '_calendar' : 'open_' + connection;
    const campaign = await saveTest({
      name: connection, triggers: [{ event: 'session_start' }],
      targeting: { missingConnection: connection, maxDaysSinceSignup: 0 },
      caps: { sessionMax: 0, deviceGapHours: 0, perUser: 2, cooldownHours: 72 },
      canvas: { elements: [{ ...createElement('button', 0), action }] },
    });
    assert.equal(campaign.targeting.missingConnection, connection);
    assert.equal(campaign.targeting.maxDaysSinceSignup, 0);
    assert.equal(campaign.caps.perUser, 2);
    assert.equal(campaign.caps.cooldownHours, 72);
    const payload = toCampaignPayload(campaign);
    assert.equal(payload.pacing.sessionMax, 0);
    assert.equal(payload.pacing.deviceGapHours, 0);
    assert.equal(payload.canvas.elements[0].action, action);
  }
});

test('trade threshold, link, gift contents and native rating survive admin save', async () => {
  const reward = { limit: 'daily', grants: [{ kind: 'flies', amount: 40 }, { kind: 'item', id: 'crown', amount: 1 }] };
  const trade = await saveTest({
    name: 'Trade', triggers: [{ event: 'trade_ready', minSpares: 5 }],
    canvas: { elements: [
      { ...createElement('button', 0), action: 'navigate', path: '/wardrobe?tab=trade' },
      { ...createElement('button', 1), action: 'claim_reward', reward },
    ] },
  });
  const store = useCampaignStore.getState();
  store.startNewSession();
  store.setCampaigns([toCampaignPayload(trade)]);
  store.emit('trade_ready', { spares: 4 });
  assert.equal(useCampaignStore.getState().pending, null);
  store.emit('trade_ready', { spares: 5 });
  const [link, gift] = useCampaignStore.getState().pending.canvas.elements;
  assert.equal(link.path, '/wardrobe?tab=trade');
  assert.equal(gift.reward.limit, 'daily');
  assert.deepEqual(gift.reward.grants.map(g => g.amount), [40, 1]);
  assert.equal(gift.reward.grants[1].id, 'crown');

  const rating = await saveTest(CAMPAIGN_STARTERS.find(s => s.key === 'rating').build({}));
  assert.equal(rating.caps.nativeReview, true);
  assert.equal(rating.caps.perUser, 1);
  assert.equal(rating.targeting.platform, 'native');
  assert.equal(rating.triggers[0].minStreak, 7);
});

test('both offer templates retain product references, countdown and repeat settings in storage', async () => {
  for (const key of ['single', 'choice']) {
    const draft = CAMPAIGN_STARTERS.find(s => s.key === key).build({
      triggers: [{ event: 'session_start' }], targeting: { payer: 'never_paid', maxDaysSinceSignup: 6 },
    });
    draft.caps.repeatAfterDays = 7;
    const products = draft.canvas.elements.filter(e => e.action === 'buy_product');
    products.forEach((e, i) => { e.productId = 'winter/option_' + i; });
    const saved = await saveTest(draft);
    assert.equal(saved.targeting.payer, 'never_paid');
    assert.equal(saved.caps.repeatAfterDays, 7);
    const elements = toCampaignPayload(saved).canvas.elements;
    const timer = elements.find(e => e.type === 'timer');
    assert.equal(timer.timerMode, 'per_user');
    assert.equal(timer.timerMinutes, 2880);
    assert.equal(timer.timerExpiry, 'close');
    assert.deepEqual(elements.filter(e => e.action === 'buy_product').map(e => [e.productId, e.text]),
      products.map(e => [e.productId, '{price}']));
  }
});
