// Node 24 with MONGOD_BINARY. Buys campaign offers through the real routes against a temporary MongoDB.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';

process.env.REVENUECAT_WEBHOOK_AUTH = 'secret';
const source = new URL('../src/', import.meta.url);
const mocks = new Map([
  ['next/server', 'export const NextResponse = Response, NextRequest = Request'],
  ['@/lib/auth', 'export const requireAuth = async () => ({ uid: globalThis.uid })'],
  ['@/lib/adminAuth', 'export const requireAdminUserId = async () => "admin", isAdminEmail = () => false'],
  ['@/lib/firebaseAdmin', 'export const getAdminStorage = () => {}'],
  ['@/lib/mongoose', 'export default async function connectMongo() {}'],
  ['@/lib/analytics/server', 'export const recordAnalyticsEvent = async (event) => { globalThis.events.push(event) }'],
  ['@/lib/revenuecat', 'export const syncPremiumFromRevenueCat = async () => {}, grantPlusDays = async () => {}'],
  ['@/lib/adpixels/server', 'export const sendAdConversion = async () => {}'],
  ['@/lib/attribution/server', 'export const applyRevenueCatAttributes = async () => {}'],
  ['@/lib/economy/ledger', 'export const logFlyGrant = async () => {}'],
  ['@/lib/skins/getCatalog', 'export const getFullCatalog = async () => [{id:"crown",name:"Crown",rarity:"rare",slot:"hat",riveIndex:1},{id:"scarf",name:"Scarf",rarity:"rare",slot:"scarf",riveIndex:1}]'],
]);
registerHooks({
  resolve(name, context, next) {
    if (mocks.has(name)) return { url: 'data:text/javascript,' + encodeURIComponent(mocks.get(name)), shortCircuit: true };
    if (name.startsWith('@/')) name = new URL(name.slice(2), source).href;
    if (context.parentURL?.startsWith(source.href) && name.startsWith('.')) name = new URL(name, context.parentURL).href;
    if (name.startsWith(source.href) && !name.endsWith('.ts')) name += '.ts';
    return next(name, context);
  },
  load(url, context, next) {
    if (url.endsWith('/lib/hungerLogic.ts')) {
      return { format: 'module', source: 'export const MAX_HUNGER_MS = 86400000', shortCircuit: true };
    }
    return next(url, context);
  },
});

const binary = process.env.MONGOD_BINARY;
if (!binary || !existsSync(binary)) throw new Error('Set MONGOD_BINARY to run this check');

const { default: Campaign } = await import('@/lib/models/Campaign');
const { default: State } = await import('@/lib/models/CampaignUserState');
const { default: StoreProduct } = await import('@/lib/models/StoreProduct');
const { default: FlyPurchase } = await import('@/lib/models/FlyPurchase');
const { default: OfferCheckout } = await import('@/lib/models/OfferCheckout');
const { default: User } = await import('@/lib/models/User');
const { GET: list } = await import('@/app/api/campaigns/route');
const { POST: reserve } = await import('@/app/api/campaigns/checkout/route');
const { POST: hook } = await import('@/app/api/webhooks/revenuecat/route');
const { PUT: edit } = await import('@/app/api/admin/campaigns/route');
const { GET: purchases } = await import('@/app/api/admin/campaigns/purchases/route');
const { CAMPAIGN_STARTERS } = await import('@/components/ui/admin/campaigns/starters');
const { DEFAULT_CAPS, DEFAULT_TARGETING, DEFAULT_RIVE, DEFAULT_CANVAS, DEFAULT_COPY } = await import('@/lib/campaigns/types');

const A = 'offers/offer_199_a';
const B = 'offers/offer_199_b';
const dir = mkdtempSync(join(tmpdir(), 'offers-'));
let mongod;
let sequence = 0;

const freePort = () => new Promise((resolve) => {
  const server = createServer().listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    server.close(() => resolve(port));
  });
});

before(async () => {
  const port = await freePort();
  mongod = spawn(binary, ['--dbpath', dir, '--port', String(port), '--bind_ip', '127.0.0.1'], { stdio: 'ignore' });
  await mongoose.connect(`mongodb://127.0.0.1:${port}/offers`, { serverSelectionTimeoutMS: 30_000 });
  await Promise.all([Campaign, State, StoreProduct, FlyPurchase, OfferCheckout].map((model) => model.init()));
});
after(async () => {
  await mongoose.disconnect();
  const closed = new Promise((resolve) => mongod.once('exit', resolve));
  mongod.kill();
  await closed;
  rmSync(dir, { recursive: true, force: true });
});
beforeEach(async () => {
  globalThis.events = [];
  await Promise.all([Campaign, State, StoreProduct, FlyPurchase, OfferCheckout].map((model) => model.deleteMany({})));
  await StoreProduct.create([
    { productId: A, offeringId: 'offers', packageId: 'offer_199_a', storeIds: ['offer_199_a'], contents: 'campaign' },
    { productId: B, offeringId: 'offers', packageId: 'offer_199_b', storeIds: ['offer_199_b'], contents: 'campaign' },
  ]);
  globalThis.uid = 'user' + ++sequence;
  await User.collection.insertOne({ _id: globalThis.uid, email: globalThis.uid + '@example.test', createdAt: new Date(), wardrobe: { flies: 0, inventory: {} } });
});

const bundle = (flies, id) => ({ limit: 'once', grants: [{ kind: 'flies', amount: flies }, { kind: 'item', id, amount: 1 }] });

async function campaign(id, left = bundle(150, 'crown'), right = bundle(200, 'scarf')) {
  const draft = CAMPAIGN_STARTERS.find((starter) => starter.key === 'choice').build({
    template: 'canvas', triggers: [{ event: 'session_start' }], targeting: DEFAULT_TARGETING, caps: DEFAULT_CAPS,
    canvas: DEFAULT_CANVAS, copy: DEFAULT_COPY, cta: { action: 'dismiss' }, rive: DEFAULT_RIVE,
  });
  const buttons = draft.canvas.elements.filter((element) => element.action === 'buy_product');
  Object.assign(buttons[0], { id: 'left', productId: A, reward: left });
  Object.assign(buttons[1], { id: 'right', productId: B, reward: right });
  const doc = (await Campaign.create({ ...draft, id, name: id, status: 'live' })).toObject();
  await State.create({ userId: globalThis.uid, campaignId: id, firstShownAt: new Date(), impressions: 1 });
  return doc;
}

const request = (body, headers = {}) => new Request('https://example.test', { method: 'POST', body: JSON.stringify(body), headers });

async function shown() {
  await State.updateMany({}, { $set: { impressions: 0 } });
  const url = new URL('https://example.test/api/campaigns?platform=ios');
  return (await (await list({ nextUrl: url, headers: new Headers() })).json()).campaigns;
}

async function checkout(campaignId, elementId, overrides = {}) {
  const found = (await shown()).find((item) => item.id === campaignId);
  const response = await reserve(request({
    campaignId, elementId, round: 0, ref: elementId === 'left' ? A : B,
    contents: found?.contents?.[elementId], ...overrides,
  }));
  return { status: response.status, ...(await response.json()) };
}

async function pay(product, { id = 'event' + ++sequence, at = Date.now(), offering = 'offers', ...rest } = {}) {
  const response = await hook(request({ event: {
    id, type: 'NON_RENEWING_PURCHASE', app_user_id: globalThis.uid, product_id: product, presented_offering_id: offering,
    transaction_id: 'tx-' + id, purchased_at_ms: at, price: 1.99, store: 'APP_STORE', environment: 'PRODUCTION', ...rest,
  } }, { authorization: 'secret' }));
  assert.equal(response.status, 200);
  return id;
}

const wardrobe = async () => {
  const { wardrobe } = await User.collection.findOne({ _id: globalThis.uid });
  return { flies: wardrobe.flies, ...wardrobe.inventory };
};

test('each side delivers its own contents and the purchase records campaign, option, flies and item', async () => {
  await campaign('winter');
  const [payload] = await shown();
  assert.deepEqual([payload.bundles.left.name, payload.bundles.left.flies], ['Crown', 150]);
  assert.deepEqual([payload.bundles.right.name, payload.bundles.right.flies], ['Scarf', 200]);
  assert.ok((await checkout('winter', 'right')).token);
  const id = await pay('offer_199_b');
  assert.deepEqual(await wardrobe(), { flies: 200, scarf: 1 });
  const saved = await FlyPurchase.findOne({ eventId: id }).lean();
  assert.deepEqual([saved.campaignId, saved.optionId, saved.optionLabel, saved.flies, saved.grants[1].id, saved.undelivered],
    ['winter', 'right', 'Right bundle', 200, 'scarf', undefined]);
  const state = await State.findOne({ userId: globalThis.uid }).lean();
  assert.equal(state.converted, true);
  assert.equal(state.checkout.paid, true);
  assert.equal(globalThis.events[0].properties.campaign_id, 'winter');
});

test('editing a live campaign does not change a checkout that already started', async () => {
  const doc = await campaign('locked');
  assert.ok((await checkout('locked', 'left')).token);
  const { _id, ...body } = JSON.parse(JSON.stringify(doc));
  body.canvas.elements.find((element) => element.id === 'left').reward = bundle(999, 'scarf');
  const saved = await edit(request(body));
  assert.equal(saved.status, 200, JSON.stringify(await saved.json()));
  await Campaign.deleteOne({ id: 'locked' });
  await State.deleteMany({ campaignId: 'locked' });
  await pay('offer_199_a');
  assert.deepEqual(await wardrobe(), { flies: 150, crown: 1 });
});

test('a popup opened before an edit is refused at checkout and nothing is reserved', async () => {
  await campaign('stale');
  const [before] = await shown();
  await Campaign.updateOne({ id: 'stale', 'canvas.elements.id': 'left' }, { $set: { 'canvas.elements.$.reward': bundle(10, 'crown') } });
  const response = await checkout('stale', 'left', { contents: before.contents.left });
  assert.equal(response.status, 409);
  assert.equal(await OfferCheckout.countDocuments(), 0);
  assert.ok((await checkout('stale', 'left')).token);
});

test('a forged option, product or contents cannot be reserved', async () => {
  await campaign('forged');
  for (const change of [{ ref: B }, { elementId: 'nope' }, { contents: 'flies::9999' }, { contents: undefined, elementId: 'left', ref: '' }]) {
    assert.equal((await checkout('forged', 'left', change)).status, 409);
  }
});

test('a repeated webhook delivers once and cannot use up another open checkout', async () => {
  await campaign('first');
  await checkout('first', 'left');
  const at = Date.now();
  const id = await pay('offer_199_a', { at });
  await campaign('second', bundle(70, 'scarf'));
  await checkout('second', 'left');
  await Promise.all([pay('offer_199_a', { id, at }), pay('offer_199_a', { id, at })]);
  assert.deepEqual(await wardrobe(), { flies: 150, crown: 1 });
  await pay('offer_199_a');
  assert.deepEqual(await wardrobe(), { flies: 220, crown: 1, scarf: 1 });
});

test('the same event arriving twice at once claims one checkout', async () => {
  await campaign('one');
  await checkout('one', 'left');
  await campaign('two', bundle(70, 'scarf'));
  await checkout('two', 'left');
  await Promise.all([1, 2, 3, 4].map(() => pay('offer_199_a', { id: 'same' + globalThis.uid })));
  assert.equal(await OfferCheckout.countDocuments({ eventId: { $exists: true } }), 1);
  assert.deepEqual(await wardrobe(), { flies: 70, scarf: 1 });
});

test('cancel frees the offer, and a payment that settles afterwards still delivers', async () => {
  await campaign('cancelled');
  const { token } = await checkout('cancelled', 'left');
  await reserve(request({ campaignId: 'cancelled', ref: A, cancel: token }));
  assert.equal((await State.findOne({ campaignId: 'cancelled' }).lean()).checkout, undefined);
  await pay('offer_199_a');
  assert.deepEqual(await wardrobe(), { flies: 150, crown: 1 });
  assert.equal((await State.findOne({ campaignId: 'cancelled' }).lean()).converted, true);
});

test('a slow approval goes to its open checkout, not to a later cancelled one', async () => {
  await campaign('waiting');
  await checkout('waiting', 'left');
  await campaign('later', bundle(70, 'scarf'));
  const { token } = await checkout('later', 'left');
  await reserve(request({ campaignId: 'later', ref: A, cancel: token }));
  await pay('offer_199_a');
  assert.deepEqual(await wardrobe(), { flies: 150, crown: 1 });
});

test('a payment with no checkout is recorded for support instead of vanishing', async () => {
  await campaign('support');
  const id = await pay('offer_199_a');
  assert.deepEqual(await wardrobe(), { flies: 0 });
  assert.equal((await FlyPurchase.findOne({ eventId: id }).lean()).undelivered, true);
  const url = new URL('https://example.test/?campaignId=support');
  const body = await (await purchases({ nextUrl: url })).json();
  assert.equal(body.undelivered[0].email, globalThis.uid + '@example.test');
});

test('totals split one option by what it contained and leave refunds out of revenue', async () => {
  await campaign('totals');
  await checkout('totals', 'left');
  await pay('offer_199_a', { id: 'paid' + globalThis.uid });
  await FlyPurchase.create({ ...(await FlyPurchase.findOne().lean()), _id: undefined, eventId: 'x', grants: bundle(300, 'crown').grants, refundedAt: new Date() });
  const url = new URL('https://example.test/?campaignId=totals');
  const { totals, purchases: rows } = await (await purchases({ nextUrl: url })).json();
  assert.equal(rows.length, 2);
  assert.deepEqual(totals.map((total) => [total.grants[0].amount, total.count, total.refunded, total.revenueUsd]).sort((a, b) => a[0] - b[0]),
    [[150, 1, 0, 1.99], [300, 1, 1, 0]]);
});

test('missing or invalid contents block publishing and hide the popup', async () => {
  for (const reward of [undefined, bundle(0, 'crown'), bundle(50, 'deleted_item'), { grants: [{ kind: 'flies', amount: 50 }] }, { grants: [...bundle(50, 'crown').grants, { kind: 'plus_days', amount: 3 }, { kind: 'item', id: 'scarf', amount: 1 }] }]) {
    await Campaign.deleteMany({});
    await State.deleteMany({});
    const doc = await campaign('broken', reward ?? { grants: [] });
    assert.equal((await shown()).length, 0);
    const { _id, ...body } = JSON.parse(JSON.stringify(doc));
    assert.equal((await edit(request(body))).status, 400);
  }
});

test('products with fixed contents keep working, including checkouts opened before this change', async () => {
  await StoreProduct.updateOne({ productId: A }, { $set: { contents: 'product', grants: bundle(40, 'crown').grants } });
  await campaign('fixed', bundle(9999, 'scarf'));
  assert.equal((await shown())[0].bundles.left.flies, 40);
  await State.updateOne({ campaignId: 'fixed' }, { $set: { checkout: { token: 't', ref: A, startedAt: new Date(Date.now() - 1000) } } });
  await pay('offer_199_a');
  assert.deepEqual(await wardrobe(), { flies: 40, crown: 1 });
  assert.equal((await State.findOne({ campaignId: 'fixed' }).lean()).converted, true);
});

test('fly shop packs are untouched', async () => {
  await pay('io.frog.tasks.flies.pinch', { offering: 'default' });
  assert.deepEqual(await wardrobe(), { flies: 35 });
});
