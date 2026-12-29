import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import mongoose from 'mongoose';

const source = new URL('../src/', import.meta.url);
const mocks = {
  '@/lib/mongoose': 'export default async () => {}',
  '@/lib/economy/ledger': 'export const movements = []; export const logFlyGrant = async entry => movements.push(entry)',
  '@/lib/taskSync': 'export const notifyUserChanged = async () => {}',
  '@/lib/skins/getCatalog': 'export const items = []; export const getCachedCatalog = async () => items; export const invalidateCatalogCache = () => {}',
};
registerHooks({
  resolve(name, context, next) {
    if (Object.hasOwn(mocks, name)) return next('data:text/javascript,' + encodeURIComponent(mocks[name]), context);
    if (name.startsWith('@/')) name = new URL(name.slice(2), source).href;
    if (context.parentURL?.startsWith(source.href) && name.startsWith('.')) name = new URL(name, context.parentURL).href;
    if (name.startsWith(source.href) && !/\.(ts|json)$/.test(name)) name += '.ts';
    return next(name, context);
  },
  load(url, context, next) {
    if (url.endsWith('/lib/hungerLogic.ts')) {
      return { format: 'module', source: 'export const MAX_HUNGER_MS = 86400000', shortCircuit: true };
    }
    if (url.endsWith('.json')) {
      return { format: 'module', source: 'export default ' + readFileSync(new URL(url), 'utf8'), shortCircuit: true };
    }
    return next(url, context);
  },
});

const { advancePuzzle, emptyPuzzle, PUZZLE, puzzleView, puzzleOffer } = await import('@/lib/quests/puzzle');
const {
  eventsOverlap, eventStatus, GALA_EVENT, GALA_OUTFIT, GALA_VIEW, lastJoinDay, pickPuzzleEvent, prizeList, prizeWords,
} = await import('@/lib/quests/puzzleEvent');
const outfitIds = GALA_OUTFIT.map(item => item.id);
const { shiftYMD } = await import('@/lib/weekStart');
const { isObtainableAt } = await import('@/lib/skins/availability');
const start = '2026-12-25';
const turn = (state, args = {}, index = 0) => advancePuzzle(state, {
  today: start, now: start, balance: 1000, prizesReady: false, event: GALA_VIEW, ...args,
}, () => index / 9);

test('one task on 11 days finishes for free even with three missed days and the worst draws', () => {
  let state = emptyPuzzle();
  assert.equal(turn(state, { questsDone: true }).changed, false);
  for (let day = 0; day < GALA_EVENT.days; day++) {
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
  const later = { today: shiftYMD(start, 14), prizesReady: true };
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
  for (const id of outfitIds) assert.equal(isObtainableAt({ id }), false);
});

test('last chance counts today, future bonuses, trades and unrevealed pieces before offering a purchase', () => {
  const today = shiftYMD(start, GALA_EVENT.days - 1);
  const state = { ...emptyPuzzle(), start, taskDay: today, pieces: [0, 1, 2, 3, 4, 5] };
  const quote = (changes = {}, date = today) => puzzleOffer(puzzleView({ ...state, ...changes }, date, 1250, GALA_VIEW));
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
  assert.ok(turn(bought.state, { today, questsDone: true, prizesReady: true }).grant);
  const finish = turn({ ...state, pieces: [0, 1, 2], bonusDay: today },
    { today, action: 'buyGap:6', balance: 1250, prizesReady: true });
  assert.equal(finish.delta, -1250);
  assert.ok(finish.grant);
});

test('unfinished puzzle expires once and stays closed even after changing timezones', () => {
  const state = { ...emptyPuzzle(), start, pieces: [0, 1, 2, 3], duplicates: [0, 1] };
  const today = shiftYMD(start, 14);
  assert.equal(turn(state, { today, action: 'buy1' }), null);
  const expired = turn(state, { today, taskDone: true, prizesReady: true });
  assert.equal(expired.delta, 40);
  assert.equal(expired.grant, false);
  assert.deepEqual(expired.state.pieces, []);
  assert.equal(turn(expired.state, { today }).delta, 0);
  assert.equal(puzzleView(expired.state, start, 0, GALA_VIEW).daysLeft, 0);
  assert.equal(turn(expired.state, { taskDone: true }).changed, false);
});

const spring = { ...GALA_EVENT, id: 'spring', title: 'Spring Party', startsOn: '2027-03-01', endsOn: '2027-03-20' };

test('an event end date shortens the time of late joiners and settles everyone', () => {
  const event = { ...GALA_VIEW, id: 'spring', days: 14, endsOn: '2027-03-20' };
  const joined = turn(emptyPuzzle(), { today: '2027-03-12', taskDone: true, event }).state;
  assert.equal(joined.eventId, 'spring');
  const view = today => puzzleView(joined, today, 0, event);
  assert.equal(puzzleView(emptyPuzzle(), '2027-03-01', 0, event).daysLeft, 14);
  assert.equal(view('2027-03-12').total, 9);
  assert.equal(view('2027-03-20').daysLeft, 1);
  assert.equal(view('2027-03-21').daysLeft, 0);
  assert.ok(turn(joined, { today: '2027-03-21', event }).state.settled);
});

test('events start, close to new players, end and overlap by date', () => {
  assert.equal(eventStatus(spring, '2027-02-28'), 'scheduled');
  assert.equal(eventStatus(spring, '2027-03-20'), 'live');
  assert.equal(eventStatus(spring, '2027-03-21'), 'ended');
  assert.equal(eventStatus({ ...spring, enabled: false }, '2027-03-05'), 'off');
  assert.equal(lastJoinDay(spring), '2027-03-16');
  assert.ok(eventsOverlap(GALA_EVENT, spring));
  assert.equal(eventsOverlap({ ...GALA_EVENT, endsOn: '2027-02-28' }, spring), false);
  const pick = (state, today, events = [spring]) => pickPuzzleEvent(events, { ...emptyPuzzle(), ...state }, today)?.id ?? null;
  assert.equal(pick({}, '2027-03-16'), 'spring');
  assert.equal(pick({}, '2027-03-17'), null);
  assert.equal(pick({ start: '2027-03-15', eventId: 'spring' }, '2027-03-18'), 'spring');
  const both = [{ ...GALA_EVENT, endsOn: '2027-02-28' }, spring];
  assert.equal(pick({ start: '2027-02-20' }, '2027-03-02', both), 'spring');
  assert.equal(pick({ start: '2027-02-20', completedAt: 'x', pending: [{}] }, '2027-03-02', both), GALA_EVENT.id);
  assert.equal(pick({ start: '2027-03-02', eventId: 'spring' }, '2027-03-05', [{ ...spring, enabled: false }]), null);
});

test('the words fit what the player really wins', () => {
  assert.equal(prizeWords(GALA_VIEW.prizes).noun, 'outfit');
  assert.equal(prizeList(GALA_VIEW), 'Top Hat, Tuxedo and Sparkler');
  const flies = [{ kind: 'flies', amount: 1500 }];
  assert.equal(prizeWords(flies).noun, 'prize');
  assert.equal(prizeList({ title: 'X', prizes: flies }), '1,500 flies');
  assert.equal(prizeWords([...GALA_VIEW.prizes, ...flies]).noun, 'prizes');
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
  const outfit = GALA_OUTFIT.map(item => ({ ...item, rarity: 'legendary' }));
  items.push(...outfit.slice(0, 2));
  await sync();
  assert.ok(!(await snapshot()).grantedAt);
  items.push(outfit[2]);
  await Promise.all([sync(), sync()]);
  await action('wear');
  const { wardrobe } = await User.findById(userId).lean();
  assert.deepEqual(wardrobe.equipped, Object.fromEntries(GALA_OUTFIT.map(({ slot, id }) => [slot, id])));
  assert.deepEqual(wardrobe.unseenItems, outfitIds);
  for (const id of outfitIds) assert.equal(wardrobe.inventory[id], 1);
  assert.equal(wardrobe.flies, 250);

  const lateUser = 'late-player';
  await User.create({
    _id: lateUser, name: lateUser, wardrobe: { flies: 750 },
    countdownGala: { ...emptyPuzzle(), revision: 6, start: shiftYMD(today, 1 - GALA_EVENT.days),
      taskDay: today, bonusDay: today, pieces: [0, 1, 2, 3, 4, 5] },
  });
  const checkout = async () => syncPuzzle({
    userId: lateUser, timezone: 'UTC', user: await puzzleAccount(lateUser), revision: 6, action: 'buyGap:3',
  });
  const results = await Promise.all([checkout(), checkout()]);
  assert.equal(results.filter(result => result.conflict).length, 1);
  const completed = await User.findById(lateUser).select('+countdownGala').lean();
  assert.equal(completed.wardrobe.flies, 0);
  assert.equal(completed.countdownGala.pieces.length, PUZZLE.tiles);
  for (const id of outfitIds) assert.equal(completed.wardrobe.inventory[id], 1);

  const { default: PuzzleEvent } = await import('@/lib/models/PuzzleEvent');
  const { default: CatalogItem } = await import('@/lib/models/CatalogItem');
  const { invalidatePuzzleEvents, resolvePrizes, syncPuzzleLocks } = await import('@/lib/quests/puzzleEventServer');
  const { getFurnitureCatalog } = await import('@/lib/room/furnitureServer');
  const chair = (await getFurnitureCatalog())[0].id;
  items.push({ slot: 'hat', id: 'party-hat', name: 'Party Hat', rarity: 'epic', riveIndex: 3 });
  items.push({ slot: 'container', id: 'party-pack', name: 'Pack', rarity: 'epic', riveIndex: 1 });
  await CatalogItem.create(items.slice(-2));
  await PuzzleEvent.create({ ...GALA_EVENT, endsOn: shiftYMD(today, -1) }, {
    ...spring, startsOn: today, endsOn: shiftYMD(today, 9), prizes: [
      { kind: 'item', id: 'party-hat', amount: 2 },
      { kind: 'item', id: 'party-pack', amount: 3 },
      { kind: 'furniture', id: chair, amount: 2 },
      { kind: 'flies', amount: 700 },
    ],
  });
  invalidatePuzzleEvents();
  const switcher = 'switcher';
  await User.create({
    _id: switcher, name: switcher, wardrobe: { flies: 1000 },
    countdownGala: { ...emptyPuzzle(), revision: 9, start: shiftYMD(today, -3), pieces: [0, 1, 2], duplicates: [1, 2] },
  });
  const play = async (args = {}) => syncPuzzle({ userId: switcher, timezone: 'UTC', user: await puzzleAccount(switcher), ...args });
  const offered = await play();
  assert.equal(offered.puzzle.event.id, 'spring');
  assert.equal(offered.puzzle.started, false);
  assert.equal(offered.puzzle.daysLeft, 10);
  const joined = await play(earn);
  assert.equal(joined.puzzle.balance, 1040);
  assert.equal(joined.puzzle.pieces.length, 2);
  let revision = joined.puzzle.revision;
  await User.updateOne({ _id: switcher }, { $set: { 'countdownGala.pending': [], 'countdownGala.pieces': [0, 1, 2, 3, 4, 5, 6, 7] } });
  const finished = await play({ action: 'buy1', revision });
  assert.ok(finished.puzzle.granted);
  assert.equal(finished.puzzle.balance, 1040 - 250 + 700);
  const winner = await User.findById(switcher).lean();
  assert.equal(winner.wardrobe.inventory['party-hat'], 2);
  assert.equal(winner.wardrobe.inventory['party-pack'], 3);
  assert.equal(winner.room.inventory[chair], 2);
  await PuzzleEvent.updateOne({ id: 'spring' }, { $set: { prizes: [{ kind: 'flies', amount: 1 }] } });
  invalidatePuzzleEvents();
  assert.equal((await play()).puzzle.event.prizes.length, 4);

  const moved = await resolvePrizes([{ ...GALA_EVENT.prizes[0], id: 'renamed' }]);
  assert.ok(moved.ready);
  assert.equal(moved.prizes[0].id, GALA_OUTFIT[0].id);
  assert.equal((await resolvePrizes([{ kind: 'item', id: 'gone', amount: 1 }])).ready, false);

  await PuzzleEvent.updateOne({ id: 'spring' }, { $set: { prizes: [{ kind: 'item', id: 'party-hat', amount: 1 }, { kind: 'item', id: 'party-pack', amount: 1 }] } });
  const locked = async id => (await CatalogItem.findOne({ id }).lean()).puzzleUntil;
  await syncPuzzleLocks();
  assert.ok(await locked('party-hat') > now);
  assert.equal(isObtainableAt({ id: 'party-hat', puzzleUntil: await locked('party-hat') }), false);
  assert.equal(await locked('party-pack'), null);
  await PuzzleEvent.updateOne({ id: 'spring' }, { $set: { enabled: false } });
  await syncPuzzleLocks();
  assert.equal(await locked('party-hat'), null);
});
