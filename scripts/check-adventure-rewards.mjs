import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import mongoose from 'mongoose';

const source = new URL('../src/', import.meta.url);
const mocks = {
  '@/lib/mongoose': 'export default async function connectMongo() {}',
  '@/lib/room/conceptServer': 'export const roomConceptFor = () => true',
  '@/lib/notifications/actions': 'export const recordNotificationAction = async () => {}',
  '@/lib/analytics/server': 'export const recordAnalyticsEvent = async () => {}',
  './config': 'export const loadFlyEconomyConfig = async () => ({ circuitBreaker: { dailyCap: 1000 } })',
};
registerHooks({
  resolve(name, context, next) {
    if (Object.hasOwn(mocks, name)) return next('data:text/javascript,' + encodeURIComponent(mocks[name]), context);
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

const binary = process.env.MONGOD_BINARY || 'C:/Program Files/MongoDB/Server/6.0/bin/mongod.exe';
test('isolated MongoDB: trips pay on return, once, and the fifth ticket becomes a gift', {
  skip: !existsSync(binary) && 'Set MONGOD_BINARY to run the MongoDB integration test',
}, async t => {
  const dir = mkdtempSync(join(tmpdir(), 'frogress-adventure-'));
  const db = spawn(binary, ['--dbpath', dir, '--port', '0', '--bind_ip', '127.0.0.1', '--wiredTigerCacheSizeGB', '0.25'],
    { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(async () => {
    await mongoose.disconnect();
    if (db.pid && db.exitCode === null && db.signalCode === null) {
      const exited = new Promise(resolve => db.once('exit', resolve));
      db.kill();
      await exited;
    }
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  });
  const port = await new Promise((resolve, reject) => {
    let log = '';
    const timeout = setTimeout(() => reject(new Error(log.slice(-500))), 15000);
    db.on('error', reject);
    db.on('exit', () => { clearTimeout(timeout); reject(new Error(log.slice(-500))); });
    db.stdout.on('data', chunk => {
      log = (log + chunk).slice(-5000);
      const match = log.match(/Waiting for connections.*?"port":(\d+)/);
      if (match) { clearTimeout(timeout); resolve(Number(match[1])); }
    });
  });
  await mongoose.connect('mongodb://127.0.0.1:' + port + '/adventure_test');
  const { default: User } = await import('@/lib/models/User');
  const { default: Ledger } = await import('@/lib/models/FlyLedger');
  await Promise.all([User.init(), Ledger.init()]);
  const { applyAdventureAction, adventureStatusFor, settleAdventureForTask } = await import('@/lib/adventure/adventureServer');
  const timezone = 'UTC';
  const HOUR = 3600_000;
  const read = id => User.findById(id).lean();
  const answer = (userId, startedAt) => applyAdventureAction({
    userId, timezone, action: 'talk-answer', isAdmin: false, choice: 'a', startedAt,
  });
  const landed = (daysAgo, extra = {}) => ({
    day: new Date(Date.now() - daysAgo * 24 * HOUR).toISOString().slice(0, 10),
    startedAt: new Date(Date.now() - daysAgo * 24 * HOUR - 5 * HOUR),
    reward: 3, journey: 'train', startSeen: true, returnSeen: false, payOnReturn: true, ...extra,
  });
  const make = (id, adventure, adventureBook) =>
    User.create({ _id: id, name: id, wardrobe: { flies: 10 }, adventure, adventureBook });
  const finishThree = async userId => {
    const taskIds = ['a', 'b', 'c'];
    await User.updateOne({ _id: userId }, {
      $set: { 'wardrobe.flyDaily': { date: new Date().toISOString().slice(0, 10), taskIds } },
    });
    await settleAdventureForTask({ userId, timezone, taskId: 'c', completed: true });
  };

  await make('leaver');
  await finishThree('leaver');
  let user = await read('leaver');
  assert.equal(user.adventure.payOnReturn, true);
  assert.equal(user.wardrobe.flies, 10);
  assert.equal((await adventureStatusFor('leaver', timezone)).talk, null);

  const trip = landed(1);
  await make('fifth', trip, { tickets: { train: 14 } });
  const waiting = await adventureStatusFor('fifth', timezone);
  assert.equal(waiting.card, 4);
  assert.equal(waiting.reward, 3);
  assert.ok(waiting.talk);
  const results = await Promise.all([1, 2, 3].map(() => answer('fifth', trip.startedAt.getTime())));
  const retry = await answer('fifth', trip.startedAt.getTime());
  for (const result of [...results, retry]) {
    assert.equal(result.payout.flies, 3);
    assert.equal(result.payout.giftId, 'gift_box_1');
    assert.equal(result.talk, null);
  }
  assert.equal(retry.payout.balance, 13);
  user = await read('fifth');
  assert.equal(user.wardrobe.flies, 13);
  assert.equal(user.wardrobe.inventory.gift_box_1, 1);
  assert.deepEqual(user.wardrobe.unseenItems, ['gift_box_1']);
  assert.equal(user.adventureBook.card, 0);
  assert.equal(user.adventureBook.tickets.train, 15);
  assert.equal(user.adventureBook.story.next, 1);

  const second = landed(1);
  await make('second', second, { tickets: { train: 1 } });
  const plain = await answer('second', second.startedAt.getTime());
  assert.deepEqual(plain.payout, { flies: 3, balance: 13, giftId: null });
  assert.equal(plain.card, 2);

  const old = landed(1, { payOnReturn: undefined });
  await make('old', old, {});
  assert.equal((await adventureStatusFor('old', timezone)).reward, 0);
  assert.deepEqual((await answer('old', old.startedAt.getTime())).payout, { flies: 0, balance: 10, giftId: null });

  await make('skipper', landed(2), { tickets: { train: 4 } });
  await finishThree('skipper');
  user = await read('skipper');
  assert.equal(user.wardrobe.flies, 13);
  assert.equal(user.adventureBook.card, 5);
  assert.equal(user.wardrobe.inventory?.gift_box_1, undefined);
  assert.equal(user.adventure.talk, undefined);
  const home = new Date(Date.now() - 5 * HOUR);
  await User.updateOne({ _id: 'skipper' }, { $set: { 'adventure.startedAt': home } });
  const late = await answer('skipper', home.getTime());
  assert.equal(late.payout.giftId, 'gift_box_1');
  assert.equal(late.payout.flies, 6);
  assert.equal(late.payout.balance, 19);
  assert.equal(late.card, 1);
});
