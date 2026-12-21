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
  '@/lib/economy/ledger': 'export const movements = []; export const logFlyGrant = async entry => movements.push(entry)',
  '@/lib/taskSync': 'export const notifyUserChanged = async () => {}',
  '@/lib/skins/getCatalog': 'export const items = []; export const getCachedCatalog = async () => items',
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

const { advancePuzzle, emptyPuzzle, GALA, puzzleView, puzzleOffer } = await import('@/lib/quests/puzzle');
const { shiftYMD } = await import('@/lib/weekStart');
const { isObtainableAt } = await import('@/lib/skins/availability');
const start = '2026-12-25';
const turn = (state, args = {}, index = 0) => advancePuzzle(state, {
  today: start, now: start, balance: 1000, outfitReady: false, ...args,
}, () => index / 9);

test('one task on 11 days finishes for free even with three missed days and the worst draws', () => {
  let state = emptyPuzzle();
  assert.equal(turn(state, { questsDone: true }).changed, false);
  for (let day = 0; day < GALA.days; day++) {
    if ([7, 9, 11].includes(day)) continue;
    const today = shiftYMD(start, day);
    const result = turn(state, { today, taskDone: true });
    state = result.state;
    assert.equal(result.delta, 0);
    assert.equal(turn(state, { today, taskDone: true }).changed, false);
    if (day < 4) assert.equal(state.pieces.length, day + 1);
  }
  assert.equal(new Set(state.pieces).size, 9);
  assert.ok(state.completedAt);
  assert.equal(state.pending.length, 11);
  assert.equal(state.duplicates.length, 2);
  const later = { today: shiftYMD(start, 14), outfitReady: true };
  const delivered = turn(state, later);
  assert.ok(delivered.grant);
  assert.equal(delivered.delta, 40);
  assert.equal(turn(delivered.state, later).grant, false);
  assert.equal(turn(delivered.state, later).delta, 0);
});

test('one bonus per day, no double drops after a date rollback or a repeated reveal', () => {
  const first = turn(emptyPuzzle(), { taskDone: true }).state;
  const both = turn(first, { questsDone: true }).state;
  assert.deepEqual(both.pending.map(d => d.source), ['task', 'quests']);
  assert.equal(turn(both, { taskDone: true, questsDone: true }).changed, false);
  assert.equal(turn(both, { taskDone: true, today: shiftYMD(start, -1) }).changed, false);
  const seen = turn(turn(both, { action: 'reveal' }).state, { action: 'reveal' }).state;
  assert.equal(turn(seen, { action: 'reveal' }), null);
  assert.deepEqual(seen.pieces, both.pieces);
});

test('trades and purchases only draw missing tiles and reject invalid spending', () => {
  const state = { ...emptyPuzzle(), start, pieces: [0, 1, 2, 3], duplicates: [1, 1, 2, 3, 1] };
  const trade = turn(state, { action: 'trade' });
  assert.deepEqual(trade.state.pieces, [0, 1, 2, 3, 4]);
  assert.deepEqual(trade.state.duplicates, []);
  assert.equal(turn(trade.state, { action: 'trade' }), null);
  assert.equal(turn(trade.state, { action: 'buy5' }), null);
  assert.equal(turn(state, { action: 'buy5', balance: 999 }), null);
  assert.equal(turn(state, { action: 'buy1', balance: 249 }), null);
  assert.equal(turn(state, { action: 'buy1' }).delta, -250);
  const pack = turn(state, { action: 'buy5' });
  assert.equal(pack.delta, -1000);
  assert.equal(new Set(pack.state.pieces).size, 9);
  assert.equal(pack.grant, false);
  assert.equal(turn(pack.state, { action: 'buy1' }), null);
  for (const id of Object.values(GALA.outfit)) assert.equal(isObtainableAt({ id }), false);
});

test('last chance counts today, future bonuses, trades and unrevealed pieces before offering a purchase', () => {
  const today = shiftYMD(start, GALA.days - 1);
  const state = { ...emptyPuzzle(), start, taskDay: today, pieces: [0, 1, 2, 3, 4, 5] };
  const quote = (changes = {}, date = today) => puzzleOffer(puzzleView({ ...state, ...changes }, date, 1250));
  assert.equal(quote({}, shiftYMD(today, -1)), null);
  assert.equal(quote({}, shiftYMD(today, 1)), null);
  assert.equal(quote({ pending: [{ source: 'task', tile: 5, duplicate: false }] }), null);
  assert.equal(quote({ pieces: [...state.pieces, 6, 7] }), null);
  assert.equal(quote({ pieces: [...state.pieces, 6], duplicates: [1, 1, 1, 1, 1] }), null);
  assert.equal(quote({ duplicates: [1, 1, 1, 1, 1] }).count, 1);
  assert.deepEqual(quote(), { missing: 3, trades: 0, daily: 1, count: 2, cost: 500 });
  assert.equal(quote({ bonusDay: today }).count, 3);
  const request = { today, action: 'buyGap:2' };
  assert.equal(turn(state, { ...request, balance: 499 }), null);
  assert.equal(turn(state, { ...request, action: 'buyGap:1' }), null);
  assert.equal(turn(state, { ...request, today: shiftYMD(today, 1) }), null);
  const bought = turn(state, request);
  assert.equal(bought.delta, -500);
  assert.equal(bought.state.pieces.length, 8);
  assert.equal(turn(bought.state, request), null);
  assert.ok(turn(bought.state, { today, questsDone: true, outfitReady: true }).grant);
  const finish = turn({ ...state, pieces: [0, 1, 2], bonusDay: today },
    { today, action: 'buyGap:6', balance: 1250, outfitReady: true });
  assert.equal(finish.delta, -1250);
  assert.ok(finish.grant);
});

test('unfinished puzzle expires once and stays closed even after changing timezones', () => {
  const state = { ...emptyPuzzle(), start, pieces: [0, 1, 2, 3], duplicates: [0, 1] };
  const today = shiftYMD(start, 14);
  assert.equal(turn(state, { today, action: 'buy1' }), null);
  const expired = turn(state, { today, taskDone: true, outfitReady: true });
  assert.equal(expired.delta, 40);
  assert.equal(expired.grant, false);
  assert.deepEqual(expired.state.pieces, []);
  assert.equal(turn(expired.state, { today }).delta, 0);
  assert.equal(puzzleView(expired.state, start, 0).daysLeft, 0);
  assert.equal(turn(expired.state, { taskDone: true }).changed, false);
});

const binary = process.env.MONGOD_BINARY || 'C:/Program Files/MongoDB/Server/6.0/bin/mongod.exe';
test('isolated MongoDB: concurrent rewards, purchases, late outfit delivery and equip', {
  skip: !existsSync(binary) && 'Set MONGOD_BINARY to run the MongoDB integration test',
}, async t => {
  const dir = mkdtempSync(join(tmpdir(), 'frogress-puzzle-'));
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
  assert.ok(port > 0);
  await mongoose.connect('mongodb://127.0.0.1:' + port + '/puzzle_test');
  const { default: User } = await import('@/lib/models/User');
  const { syncPuzzle, puzzleAccount } = await import('@/lib/quests/puzzleServer');
  const { items } = await import('@/lib/skins/getCatalog');
  const { movements } = await import('@/lib/economy/ledger');
  const userId = 'test';
  await User.create({ _id: userId, name: userId, wardrobe: { flies: 1750 } });
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const task = { type: 'weekly', completedDates: [today], completedAtByDate: { [today]: now } };
  const sync = async (args = {}) => syncPuzzle({ userId, timezone: 'UTC', user: await puzzleAccount(userId), ...args });
  for (const invalid of [{ ...task, isTutorial: true }, { ...task, type: 'backlog' }, { ...task, completedAtByDate: {} }]) {
    assert.equal((await sync({ tasks: [invalid] })).puzzle.started, false);
  }
  const earn = { tasks: [task], quests: [{ windowKey: today, logic: [{ progress: 1, target: 1 }] }] };
  await Promise.all([sync(earn), sync(earn), sync(earn)]);
  const snapshot = async () => (await puzzleAccount(userId)).countdownGala;
  assert.equal((await snapshot()).pending.length, 2);
  const action = async action => sync({ action, revision: (await snapshot()).revision });
  await action('reveal');
  await action('reveal');
  const buy = { action: 'buy5', revision: (await snapshot()).revision };
  const purchases = await Promise.all([sync(buy), sync(buy)]);
  assert.equal(purchases.filter(p => p.conflict).length, 1);
  assert.equal((await puzzleAccount(userId)).wardrobe.flies, 750);
  assert.equal(movements.length, 1);
  await action('buy1');
  await action('buy1');
  assert.ok((await snapshot()).completedAt);
  assert.ok(!(await snapshot()).grantedAt);
  const outfit = Object.entries(GALA.outfit).map(([slot, id]) => ({ slot, id, riveIndex: 7 }));
  items.push(...outfit.slice(0, 2));
  await sync();
  assert.ok(!(await snapshot()).grantedAt);
  items.push(outfit[2]);
  await Promise.all([sync(), sync()]);
  await action('wear');
  const { wardrobe } = await User.findById(userId).lean();
  assert.deepEqual(wardrobe.equipped, GALA.outfit);
  assert.deepEqual(wardrobe.unseenItems, Object.values(GALA.outfit));
  for (const id of Object.values(GALA.outfit)) assert.equal(wardrobe.inventory[id], 1);
  assert.equal(wardrobe.flies, 250);

  const lateUser = 'late-player';
  await User.create({
    _id: lateUser, name: lateUser, wardrobe: { flies: 750 },
    countdownGala: { ...emptyPuzzle(), revision: 6, start: shiftYMD(today, 1 - GALA.days),
      taskDay: today, bonusDay: today, pieces: [0, 1, 2, 3, 4, 5] },
  });
  const checkout = async () => syncPuzzle({
    userId: lateUser, timezone: 'UTC', user: await puzzleAccount(lateUser), revision: 6, action: 'buyGap:3',
  });
  const results = await Promise.all([checkout(), checkout()]);
  assert.equal(results.filter(result => result.conflict).length, 1);
  const completed = await User.findById(lateUser).select('+countdownGala').lean();
  assert.equal(completed.wardrobe.flies, 0);
  assert.equal(completed.countdownGala.pieces.length, GALA.tiles);
  for (const id of Object.values(GALA.outfit)) assert.equal(completed.wardrobe.inventory[id], 1);
});
