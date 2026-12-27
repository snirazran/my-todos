// Run with Node 24. Resolve the same local aliases as tsconfig, without a test server.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

registerHooks({
  resolve(name, context, next) {
    if (name.startsWith('@/')) name = new URL('../src/' + name.slice(2), import.meta.url).href;
    if ((name.startsWith('.') || name.startsWith('file:')) && !/\.(?:ts|js|mjs)$/.test(name)) name += '.ts';
    return next(name, context);
  },
});

const { DEFAULT_CAPS, DEFAULT_TARGETING, DEFAULT_RIVE, DEFAULT_CANVAS, DEFAULT_COPY } = await import('@/lib/campaigns/types');
const { sanitizeCanvas } = await import('@/lib/campaigns/sanitizeCanvas');
const { campaignProductRefs, textPriceRef, fillTokens } = await import('@/lib/campaigns/tokens');
const { toCampaignPayload, evaluateCampaign, personalDeadline } = await import('@/lib/campaigns/eligibility');
const { reviewCampaign, blocksGoingLive } = await import('@/lib/campaigns/review');
const { CAMPAIGN_STARTERS } = await import('@/components/ui/admin/campaigns/starters');
const { useCampaignStore } = await import('@/lib/campaigns/orchestrator');
const { describeBundle } = await import('@/lib/campaigns/bundles');

function offer(key = 'choice') {
  const draft = CAMPAIGN_STARTERS.find((s) => s.key === key).build({
    id: 'starter', template: 'canvas', status: 'test', triggers: [{event: 'session_start'}],
    targeting: DEFAULT_TARGETING, caps: DEFAULT_CAPS, canvas: DEFAULT_CANVAS,
    copy: DEFAULT_COPY, cta: {action: 'dismiss'}, offer: {}, rive: DEFAULT_RIVE, assets: [],
  });
  let i = 0;
  for (const button of draft.canvas.elements) {
    if (button.action === 'buy_product') button.productId = 'starter/' + (++i);
  }
  return draft;
}
const admin = { isAdmin: true, platform: 'ios', isPlus: true };
const state = { firstShownAt: new Date('2026-12-01T10:00Z'), impressions: 1, dismissals: 0, converted: false };
test('1PO and 2PO custom art, independent product IDs, styles and live prices survive normalization', () => {
  for (const key of ['single', 'choice']) {
    const draft = offer(key);
    draft.offer.customArtwork = true;
    draft.canvas.elements[2].fontFamily = 'Georgia';
    draft.canvas.elements[2].opacity = 0;
    draft.canvas = sanitizeCanvas({ ...draft.canvas, aspect: 0.5625, fill: '#203050', imageFit: 'cover', corner: 8 });
    const payload = toCampaignPayload(draft);
    assert.equal(payload.offer.layout, key);
    assert.equal(payload.offer.customArtwork, true);
    assert.equal(payload.canvas.fill, '#203050');
    assert.equal(payload.canvas.aspect, 0.5625);
    assert.equal(payload.canvas.imageFit, 'cover');
    assert.equal(payload.canvas.corner, 8);
    const buttons = payload.canvas.elements.filter((e) => e.action === 'buy_product');
    assert.equal(buttons[0].fontFamily, 'Georgia');
    assert.equal(buttons[0].opacity, 0);
    assert.deepEqual(campaignProductRefs(payload).charged, key === 'single' ? ['starter/1'] : ['starter/1', 'starter/2']);
    const prices = { 'starter/1': {formatted: '$1.99'}, 'starter/2': {formatted: '$3.99'} };
    assert.deepEqual(buttons.map((b) => fillTokens(b.text, {prices}, textPriceRef(b, payload), '')),
      key === 'single' ? ['$1.99'] : ['$1.99', '$3.99']);
    assert.equal(blocksGoingLive(reviewCampaign(draft)), false, JSON.stringify(reviewCampaign(draft)));
  }
});
test('missing or duplicate choices block publishing', () => {
  for (const ref of ['', 'starter/1']) {
    const draft = offer();
    draft.canvas.elements[3].productId = ref;
    assert.ok(blocksGoingLive(reviewCampaign(draft)));
  }
});
test('48-hour windows, repeat after seven days, and exclusion after payment', () => {
  const draft = offer();
  draft.caps.repeatAfterDays = 7;
  const end = personalDeadline(draft, state);
  assert.equal(end, Date.parse('2026-12-03T10:00Z'));
  const next = new Date('2026-12-10T10:00Z');
  assert.equal(evaluateCampaign(draft, admin, state, new Date(end)).eligible, false);
  assert.equal(evaluateCampaign(draft, admin, state, next).eligible, true);
  assert.equal(toCampaignPayload(draft, state, next).round, 1);
  assert.equal(toCampaignPayload(draft, state, next).firstShownAt, null);
  for (const patch of [{converted:true}, {checkout:{ref:'starter/1'}}]) {
    assert.equal(evaluateCampaign(draft, admin, {...state,...patch}, next).eligible, false);
  }
});
test('only disconnected admins see test campaigns and web excludes native reviews', () => {
  const draft = offer();
  draft.targeting = {...draft.targeting, missingConnection:'calendar'};
  assert.equal(evaluateCampaign(draft, {...admin, isAdmin:false}).eligible, false);
  assert.equal(evaluateCampaign(draft, {...admin, connections:{calendar:true}}).eligible,false);
  assert.equal(evaluateCampaign(draft, {...admin, connections:{calendar:false}}).eligible,true);
  assert.equal(evaluateCampaign(offer('rating'), {...admin, platform:'web'}).eligible,false);
});
test('guided offers disclose every grant and reject extra or unavailable items', () => {
  const grants = [{kind:'flies',amount:50},{kind:'item',id:'crown',amount:1}];
  const items = [{id:'crown',name:'Crown',rarity:'rare'}];
  assert.equal(describeBundle(grants, items).flies,50);
  assert.equal(describeBundle(grants, []), undefined);
  assert.equal(describeBundle([...grants,grants[1]], items), undefined);
});
test('native rating requests accept only good moments', () => {
  const draft = offer('rating');
  for (const event of ['streak_milestone', 'day_cleared', 'puzzle_completed', 'focus_completed', 'quest_claimed']) {
    draft.triggers = [{ event }];
    assert.equal(blocksGoingLive(reviewCampaign(draft)), false, event);
  }
  for (const event of ['session_start', 'insufficient_flies', 'shop_abandoned']) {
    draft.triggers = [{ event: 'day_cleared' }, { event }];
    assert.equal(blocksGoingLive(reviewCampaign(draft)), true, event);
  }
});
test('clearing the day outranks the plain task trigger that fires with it', () => {
  const day = { ...offer('announcement'), priority: 50 };
  const task = { ...day, id: 'task' };
  day.triggers = [{ event: 'day_cleared' }];
  task.triggers = [{ event: 'task_completed' }];
  globalThis.window = { location: { pathname: '/' }, localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} };
  const store = useCampaignStore.getState();
  store.setCampaigns([toCampaignPayload(task), toCampaignPayload(day)]);
  store.setBusy('test', true);
  store.emit('day_cleared');
  store.emit('task_completed');
  const { pending } = useCampaignStore.getState();
  assert.equal(pending.id, 'starter');
  assert.equal(pending.firedBy, 'day_cleared');
  delete globalThis.window;
});
