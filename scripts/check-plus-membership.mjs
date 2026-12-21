// Node 24. These checks do not contact a store or change a subscription.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Capacitor } from '@capacitor/core';
import { manageTarget, plusPhase } from '../src/lib/plusStatus.ts';

function member(overrides = {}) {
  return {
    isPremium: true,
    source: 'subscription',
    subscription: { periodType: 'normal', store: 'app_store', willRenew: true, ...overrides },
  };
}

test('renewing, cancelled and billing issue states stay distinct during a trial', () => {
  assert.equal(plusPhase(member({ periodType: 'trial' })), 'trial');
  assert.equal(plusPhase(member({ periodType: 'trial', willRenew: false })), 'trial_cancelled');
  assert.equal(plusPhase(member({ periodType: 'trial', billingIssue: true })), 'billing_issue');
  assert.equal(plusPhase(member()), 'active');
  assert.equal(plusPhase(member({ willRenew: false })), 'cancelled');
});

test('previews and gifts have no billing destination', () => {
  const gift = { isPremium: true, source: 'gift', subscription: null };
  const preview = { ...gift, preview: { phase: 'active' } };
  assert.equal(plusPhase(gift), 'gift');
  assert.equal(plusPhase(preview), 'preview');
  assert.equal(plusPhase({ ...gift, isPremium: false }), 'inactive');
  assert.equal(manageTarget(gift), null);
  assert.equal(manageTarget(preview), null);
});

test('Apple management works both on iOS and away from the purchase device', t => {
  const platform = t.mock.method(Capacitor, 'getPlatform', () => 'ios');
  assert.equal(manageTarget(member()).url, 'https://apps.apple.com/account/subscriptions');
  platform.mock.mockImplementation(() => 'android');
  assert.equal(manageTarget(member()).url, 'https://account.apple.com/account/manage/section/subscriptions');
});

test('Play management uses the subscription ID without the base plan', () => {
  const play = productId => manageTarget(member({ store: 'play_store', productId })).url;
  const url = new URL(play('frog.plus:annual'));
  assert.equal(url.hostname, 'play.google.com');
  assert.equal(url.searchParams.get('package'), 'io.frog.tasks');
  assert.equal(url.searchParams.get('sku'), 'frog.plus');
  assert.equal(play(null), 'https://play.google.com/store/account/subscriptions');
});

test('web subscriptions use the provider portal or show instructions', () => {
  const web = managementUrl => manageTarget(member({ store: 'web', managementUrl }));
  assert.equal(web('https://example.org/billing').url, 'https://example.org/billing');
  assert.equal(web(null).kind, 'steps');
  assert.equal(web('http://example.org/billing').kind, 'steps');
});
