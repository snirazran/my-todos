import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = new URL('../src/', import.meta.url);
const mocked = new Map([
  ['@/lib/models/User', 'export default globalThis.fakeUsers'],
  ['@/lib/models/Task', 'export default globalThis.fakeTasks'],
  ['@/lib/models/NotificationVisit', 'export default globalThis.fakeVisits'],
  ['@/lib/models/FriendRequest', 'export default { exists: async () => true }'],
  ['@/lib/models/TaskBond', 'export default { exists: async ({ bondId }) => bondId !== "expired" }'],
  ['@/lib/firebaseAdmin', 'export function getAdminMessaging() { return globalThis.fakeMessaging }'],
  ['@/lib/analytics/server', 'export async function recordAnalyticsEvent(e) { globalThis.events.push(e) }'],
  ['@/lib/auth', 'export async function requireUserId() { return globalThis.fakeUid }'],
  ['@/lib/mongoose', 'export default async function connectMongo() {}'],
  ['@/lib/quests/streak', 'export const previousDayKey = day => new Date(Date.parse(day)-86400000).toISOString().slice(0, 10)'],
  ['@/lib/quests/engine', 'export const isPremiumUser = () => false'],
  ['@/lib/streak/loginStreak', `
    export const SAVER_MUTE_THRESHOLD = 7, RESCUE_MIN_TASK_STREAK = 3;
    export const loadLoginStreakConfig = async () => ({ isActive: true, saverMinStreak: 1 });
    export const readLoginStreakState = () => globalThis.streak;
    export const computeGap = () => 0;
    export const applyShieldCoverage = async () => { globalThis.coverageChecks++; };
  `],
  ['@/lib/streak/taskStreaks', 'export const findTaskStreaksAtRisk = async () => globalThis.habits'],
  ['@/lib/streak/analytics', 'export function recordShieldUsed() {} export function recordStreakBroken() {}'],
  ['@/lib/shields/engine', `
    export const canRescue = () => false, applyMonthlyGrant = v => v;
    export const loadShieldConfig = async () => ({}), readShieldState = () => ({count:0});
  `],
  ['@/lib/room/conceptServer', 'export const roomConceptFor = () => true'],
  ['@/lib/skins/wishlistAlerts', 'export const runWishlistDealAlerts = async () => ({sent:0})'],
  ['@/lib/models/FlyGameRun', 'export default { exists: async () => globalThis.played }'],
  ['@/lib/flyChallengeServer', 'export const dailyRunId = () => "daily"'],
  ['@/lib/leap/sync', 'export const loadLeapContext = async () => globalThis.leap'],
  ['@/lib/leap/hop', 'export const weekTargets = ctx => ctx.targets'],
  ['next/server', 'export const NextResponse = Response; export const NextRequest = Request'],
]);
registerHooks({
  resolve(name, context, next) {
    if (mocked.has(name)) return { url: 'data:text/javascript,' + encodeURIComponent(mocked.get(name)), shortCircuit: true };
    if (name.startsWith('@/')) name = new URL(name.slice(2) + '.ts', source).href;
    if (context.parentURL?.startsWith(source.href) && name.startsWith('.') && !name.endsWith('.ts')) name += '.ts';
    return next(name, context);
  },
});

let prefs, tasks, messages, tickets, writes, reject;
function user() { return { _id: 'me', notificationPrefs: prefs, frogName: 'Cookie', ...globalThis.extra }; }
globalThis.fakeUsers = {
  findById: () => ({ select: () => ({ lean: async () => user() }) }),
  find: () => ({ select: () => ({ lean: () => Object.assign(Promise.resolve([user()]), { exec: async () => [user()] }) }) }),
  exists: async () => true,
  findOneAndUpdate: (filter, update) => ({ lean: async () => {
    if (update.$unset?.['notificationPrefs.socialQueue']) {
      const before = { ...prefs };
      delete prefs.socialQueue;
      return before.socialQueue?.length ? { notificationPrefs: before } : null;
    }
    if (prefs.lease || (filter['notificationPrefs.lastOptionalDay'] &&
        filter['notificationPrefs.lastOptionalDay'].$ne === prefs.lastOptionalDay)) return null;
    prefs.lease = update.$set['notificationPrefs.lease'];
    return { notificationPrefs: { ...prefs } };
  } }),
  async updateOne(filter, update) {
    writes.push(update);
    const stickerGap = filter['notificationPrefs.lastStickerAt'];
    if (stickerGap && prefs.lastStickerAt > stickerGap.$not.$gt) return { modifiedCount: 0 };
    if (update.$set?.['notificationPrefs.alarmLease'] && prefs.alarmLease) return { modifiedCount: 0 };
    if (update.$unset?.['notificationPrefs.alarmLease']) delete prefs.alarmLease;
    if (update.$unset?.['notificationPrefs.lease']) delete prefs.lease;
    for (const [k, v] of Object.entries(update.$set ?? {})) {
      const [key, nested] = k.replace('notificationPrefs.', '').split('.');
      prefs[key] = nested ? { ...prefs[key], [nested]: v } : v;
    }
    if (update.$inc) prefs.reminderIgnoredCount++;
    const waiting = update.$push?.['notificationPrefs.socialQueue'];
    if (waiting) prefs.socialQueue = [...prefs.socialQueue ?? [], ...waiting.$each];
    else if (update.$push) prefs.snoozes = [update.$push['notificationPrefs.snoozes']];
    return { modifiedCount: 1 };
  },
};
globalThis.fakeTasks = {
  find() {
    return { lean: () => Object.assign(Promise.resolve(tasks), { exec: async () => tasks }) };
  },
  async updateOne(filter, update) {
    const task = tasks.find(t => t.id === filter.id);
    const keys = task.reminderSentKeys ??= [];
    if (update.$pull) task.reminderSentKeys = keys.filter(k => k !== update.$pull.reminderSentKeys);
    else if (keys.includes(filter.reminderSentKeys.$ne)) return { modifiedCount: 0 };
    else keys.push(update.$addToSet.reminderSentKeys);
    return { modifiedCount: 1 };
  },
};
globalThis.fakeVisits = {
  async create(row) { tickets.set(row._id, row); },
  async deleteOne({ _id }) { tickets.delete(_id); },
  findOne({ _id, userId }) {
    const row = tickets.get(_id);
    return { lean: async () => row?.userId === userId ? row : null };
  },
  async updateOne({ _id }, update) { Object.assign(tickets.get(_id), update.$set); return { modifiedCount: 1 }; },
};
globalThis.fakeMessaging = {
  async send(msg) {
    if (reject || msg.token === 'bad') throw new Error('offline');
    messages.push(msg);
  },
};

const { canInterrupt, clockFor, eveningTime, freshTrip, inEvening, routinePaused, HOUR, MINUTE } = await import('@/lib/notifications/policy');
const { candidateDates, dueGroups, occurrences } = await import('@/lib/notifications/schedule');
const { taskNote, timerPhaseEndMessage, streakNote, companionNote, trainNote, storyContinuation } = await import('@/lib/notifications/frogVoice');
const { storyEpisodeAt, TRAIN_STORY } = await import('@/lib/adventure/story');
const { publicPreferences, preferenceChange } = await import('@/lib/notifications/preferences');
const { sendBuddyPush } = await import('@/lib/buddy/push');
const { sendOptional } = await import('@/lib/notifications/optional');
const { POST: open } = await import('@/app/api/notifications/open/route');
const { GET: scheduled } = await import('@/app/api/cron/send-scheduled-task-reminders/route');
const { GET: optional } = await import('@/app/api/cron/send-reminders/route');
const { onArrival, takePushGreeting } = await import('@/lib/notifications/pushGreeting');
const day = '2026-12-20';
const now = Date.parse(day + 'T18:00:00Z');
const alarm = { id: 't1', userId: 'me', date: day, type: 'regular', startTime: '18:10', reminder: '10m', text: 'Private task' };
function reset() {
  globalThis.extra = {};
  globalThis.coverageChecks = 0;
  globalThis.streak = { lastDayKey: day, count: 1, protectedDayKeys: [], notif: { saverIgnoredCount: 0 } };
  globalThis.habits = [];
  globalThis.played = false;
  globalThis.leap = null;
  globalThis.fakeUid = 'me';
  globalThis.events = [];
  prefs = { timezone: 'UTC', enabled: true, fcmTokens: ['one', 'bad'], reminderIgnoredCount: 0 };
  tasks = [];
  messages = [];
  tickets = new Map();
  writes = [];
  reject = false;
}
const time = (ms, tz = 'UTC') => clockFor({ timezone: tz }, new Date(ms));
const tap = body => open(new Request('https://test.invalid', { method: 'POST', body: JSON.stringify(body) }));
const cron = () => scheduled({ headers: { get: () => 'Bearer ' + process.env.CRON_SECRET } });
const sweep = () => optional({ headers: { get: () => 'Bearer ' + process.env.CRON_SECRET } });

test('local quiet hours, recent activity, focus, alerts and train freshness', () => {
  reset();
  assert.equal(time(now, 'Asia/Kathmandu').minute, 23 * 60 + 45);
  assert.equal(time(now + 6 * HOUR).minute, 0);
  assert.equal(time(now, 'bad zone').timezone, 'UTC');
  for (const hour of [0, 8, 9, 18, 20, 21, 23]) {
    assert.equal(canInterrupt(prefs, time(now + (hour - 18) * HOUR)), hour >= 9 && hour < 21);
  }
  for (const key of ['lastActiveAt', 'lastNotifiedAt', 'lastScheduledAt', 'lastBuddyAt']) {
    assert.equal(canInterrupt({ ...prefs, [key]: new Date(now - MINUTE) }, time(now)), false);
  }
  assert.equal(canInterrupt(prefs, time(now), { status: 'running' }), false);
  assert.equal(canInterrupt(prefs, time(now), { status: 'paused' }), true);
  assert.equal(freshTrip(now, time(now + HOUR)), true);
  assert.equal(freshTrip(now - 2 * HOUR, time(now)), false);
  assert.equal(freshTrip(now + MINUTE, time(now)), false);
  assert.equal(freshTrip(now - 20 * HOUR, time(now - 9 * HOUR)), false);
});

test('automatic timing counts distinct recent days and respects an explicit choice', () => {
  reset();
  const sample = { day, minute: 1170 };
  prefs.eveningActivity = [sample, sample, sample, { ...sample, day: '2026-11-30' }];
  assert.equal(eveningTime(prefs, day), 1200);
  prefs.eveningActivity.push({ ...sample, day: '2026-12-18' }, { ...sample, day: '2026-12-19' });
  assert.equal(eveningTime(prefs, day), 1140);
  assert(inEvening({ ...prefs, eveningMinutes: 1080 }, time(now)));
  assert(!inEvening({ ...prefs, eveningMinutes: 1080 }, time(now + 30 * MINUTE)));
  assert.equal(eveningTime({ ...prefs, quietFrom: 19 }, day), 1110);
  assert(routinePaused({ reminderIgnoredCount: 2, lastRoutineAt: new Date(now - 71 * HOUR) }, now));
  assert(!routinePaused({ reminderIgnoredCount: 2, lastRoutineAt: new Date(now - 72 * HOUR) }, now));
  assert(routinePaused({ reminderIgnoredCount: 3 }, now));
  assert(!publicPreferences(prefs, now).taskPreviews);
  assert(!publicPreferences(prefs, now).savedDeals);
  assert(!('fcmTokens' in publicPreferences(prefs, now)));
  for (const key of ['fcmTokens', '__proto__', 'enabled', '$set']) assert.equal(preferenceChange(key, true), null);
  assert.equal(preferenceChange('eveningMinutes', 2), null);
});

test('advances, follow-ups, exact grouping, completion and suppressed weekly occurrences', () => {
  const midnight = Date.parse(day + 'T00:00Z');
  const list = [
    { ...alarm, startTime: '00:10' },
    { ...alarm, id: 'prev', startTime: '23:30', date: '2026-12-19', reminder: 'after_30m' },
    { ...alarm, startTime: '00:10', completed: true },
    { ...alarm, startTime: '00:10', type: 'weekly', repeatStartDate: day, dayOfWeek: 0, suppressedDates: [day] },
  ];
  const groups = dueGroups(occurrences(list, candidateDates(new Date(midnight), 'UTC'), 'UTC'), midnight);
  assert.deepEqual(groups.map(g => g.map(o => o.task.id)), [['t1', 'prev']]);
  assert.equal(dueGroups(groups[0], midnight + 11 * MINUTE).length, 0);
  assert.equal(taskNote(groups[0], midnight, 'UTC', true).title, '2 reminders for now');
  assert.match(taskNote(groups[0].slice(1), midnight, 'UTC', false).body, /11:30 pm/);
  assert.equal(candidateDates(new Date(midnight - MINUTE), 'UTC')[1], day);
  const ny = occurrences([alarm], [day], 'America/New_York')[0];
  assert.equal(ny.due, now + 5 * HOUR);
});

test('voice stays private, rotates, and uses the real episode and timer phase', () => {
  const row = occurrences([alarm], [day], 'UTC');
  assert.equal(taskNote(row, now, 'UTC', true).title, alarm.text);
  assert.equal(taskNote(row, now, 'UTC', false).title, 'Task reminder');
  assert.match(taskNote(row, now, 'UTC', false).body, /6 pm|6:10 pm, in 10 minutes/);
  assert.match(taskNote(row, now + 8 * MINUTE, 'UTC', false).body, /in 2 minutes/);
  assert.equal(timerPhaseEndMessage('focus', true).type, 'break_started');
  assert(!timerPhaseEndMessage('focus', false).body.includes('has started'));
  assert.equal(timerPhaseEndMessage('break', true).type, 'break_complete');
  assert.match(streakNote('Cookie', 7, [], false).body, /8 days/);
  assert.match(streakNote('', 7, [], true).body, /Lily Pad/);
  assert.match(streakNote('', 0, [5], false).body, /day 6/);
  assert.notEqual(companionNote('', 'train').body, companionNote('', 'train', { train: 1 }).body);
  for (const episode of TRAIN_STORY) {
    const push = trainNote('Cookie', episode, 0);
    assert.equal(push.title, 'Cookie');
    assert(!push.body.includes('🐸'));
    assert(!storyContinuation(episode).includes(push.body));
    assert(episode.choices.every(choice => choice.reaction && choice.next));
  }
  assert.match(storyContinuation(storyEpisodeAt(0)), /cows/);
  assert.match(trainNote('', storyEpisodeAt(3), 30).body, /30 minutes/);
  onArrival({ type: 'scheduled_task_reminder', at: now, items: [{ done: true }] });
  assert.match(takePushGreeting().text, /Already done/);
  assert.equal(takePushGreeting(), null);
});

test('shared claim, collision suppression, fail-all retry and partial acceptance', async t => {
  reset();
  t.mock.timers.enable({ apis: ['Date'], now });
  const request = { userId: 'me', category: 'progressNotes', day, note: companionNote('Cookie', 'train'),
    destination: { type: 'train_ready', path: '/' } };
  tasks = [{ ...alarm }];
  assert.equal(await sendOptional(request), false);
  tasks = [];
  reject = true;
  assert.equal(await sendOptional(request), false);
  assert.equal(prefs.lease, undefined);
  assert.equal(prefs.lastOptionalDay, undefined);
  assert.equal(prefs.reminderIgnoredCount, 0);
  assert.equal(tickets.size, 0);
  reject = false;
  const results = await Promise.all([sendOptional(request), sendOptional({ ...request, category: 'trainStories' })]);
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(await sendOptional(request), false);
  assert.equal(prefs.lastOptionalDay, day);
  assert.equal(prefs.reminderIgnoredCount, 1);
  assert.equal(messages.length, 1);
  assert.equal(events.length, 1);
});

test('requested reminders bypass the cap, retry, group, and resolve privately after a tap', async t => {
  reset();
  t.mock.timers.enable({ apis: ['Date'], now });
  prefs.lastOptionalDay = day;
  prefs.lastActiveAt = new Date(now);
  tasks = [{ ...alarm }, { ...alarm, id: 't2', startTime: '18:00', reminder: 'at_time' }];
  reject = true;
  await cron();
  assert(tasks.every(task => task.reminderSentKeys.length === 0));
  reject = false;
  await Promise.all([cron(), cron()]);
  await cron();
  assert.equal(messages.length, 1);
  assert.equal(messages[0].notification.title, '2 reminders for now');
  assert(!JSON.stringify(messages).includes(alarm.text));
  const { visit } = messages[0].data;
  globalThis.fakeUid = 'someone-else';
  assert.equal((await tap({ visit })).status, 404);
  globalThis.fakeUid = 'me';
  tasks[0].completed = true;
  const landing = await (await tap({ visit })).json();
  assert.deepEqual(landing.items.map(i => i.done), [true, false]);
  assert((await (await tap({ visit, snooze: 't2' })).json()).snoozed);
  assert.equal(events.filter(e => e.name === 'notification_opened').length, 1);
  assert(!JSON.stringify(events).includes(alarm.text));
  assert.equal(events[0].properties.variant, 'warm_wry_v1');
  t.mock.timers.tick(10 * MINUTE);
  await cron();
  assert.equal(messages.length, 2);
  assert.match(messages[1].notification.body, /Ten minutes/);
  tasks[1].startTime = '19:00';
  assert.equal((await (await tap({ visit })).json()).items.length, 1);
});

test('day two stays quiet, shield processing runs, established streak beats the story', async t => {
  reset();
  t.mock.timers.enable({ apis: ['Date'], now });
  prefs.eveningMinutes = 1080;
  streak.lastDayKey = '2026-12-19';
  await sweep();
  assert.equal(coverageChecks, 1);
  assert.equal(messages.length, 0);
  streak.count = 7;
  extra.adventure = { day, startedAt: new Date(now - 5 * HOUR) };
  await sweep();
  assert.equal(messages.length, 1);
  assert.equal(messages[0].data.type, 'streak_saver');
  assert.equal(messages[0].notification.title, 'Cookie');
  assert.equal((await (await tap(messages[0].data)).json()).nextCount, 8);
});

test('a story reserves only the matching unanswered trip, then expires', async t => {
  reset();
  t.mock.timers.enable({ apis: ['Date'], now });
  extra.adventure = { day, startedAt: new Date(now - 5 * HOUR) };
  extra.adventureBook = { story: { next: 1 } };
  await sweep();
  assert.equal(messages.length, 1);
  assert.equal(messages[0].data.type, 'adventure_back');
  assert.match(messages[0].notification.body, /snail/);
  const destination = () => tap(messages[0].data).then(response => response.json());
  assert.equal((await destination()).episode, 'train-02');
  extra.adventure.talk = { choice: 'a' };
  assert.equal((await destination()).type, 'updated');
  delete extra.adventure.talk;
  extra.adventure.startedAt = new Date(now - 6 * HOUR);
  assert.equal((await destination()).type, 'updated');
  prefs.lastOptionalDay = undefined;
  prefs.lastNotifiedAt = undefined;
  await sweep();
  assert.equal(messages.length, 1);
});

test('an open task alone is silent, a reachable train or gift gets a note, only unplayed games qualify', async t => {
  reset();
  t.mock.timers.enable({ apis: ['Date'], now });
  prefs.eveningMinutes = 1080;
  tasks = [{ ...alarm, startTime: undefined, reminder: undefined }];
  await sweep();
  assert.equal(messages.length, 0);
  extra.adventureCharge = { day, taskIds: ['x','y'] };
  await sweep();
  assert.equal(messages[0].data.type, 'train_ready');
  reset();
  prefs.eveningMinutes = 1080;
  tasks = [{ ...alarm, startTime: undefined, reminder: undefined }];
  globalThis.leap = { todayKey: day, weekDoc: {}, ledger: { openToday: 1, hops: 4, hopKeys: ['solo:t1|' + day] },
    targets: [{ id: 'leap', available: true, target: 5 }] };
  await sweep();
  assert.equal(messages.length, 0);
  globalThis.leap.ledger.hopKeys = [];
  await sweep();
  assert.equal(messages[0].data.type, 'leap_reminder');
  reset();
  t.mock.timers.setTime(now - 6 * HOUR);
  await sweep();
  assert.equal(messages.length, 0);
  prefs.flyCatch = true;
  globalThis.played = true;
  await sweep();
  assert.equal(messages.length, 0);
  globalThis.played = false;
  await sweep();
  assert.equal(messages[0].data.type, 'fly_catch');
});

test('gifts and invites name the friend, rotate, respect their switch and open the right item', async t => {
  reset();
  t.mock.timers.enable({ apis: ['Date'], now });
  const gift = { type: 'friend_gift', path: '/', mail: 'gift:g1', from: 'Dana' };
  await sendBuddyPush('me', gift);
  await sendBuddyPush('me', gift);
  assert.equal(messages.length, 2);
  assert.equal(messages[0].notification.title, 'A gift from Dana');
  assert.notEqual(messages[0].notification.body, messages[1].notification.body);
  assert(!JSON.stringify(events).includes('Dana'));
  const landing = await (await tap(messages[0].data)).json();
  assert.equal(landing.mail, 'gift:g1');
  assert.equal(landing.path, '/');
  prefs.friendGifts = false;
  await sendBuddyPush('me', gift);
  assert.equal(messages.length, 2);
  await sendBuddyPush('me', { type: 'friend_request', path: '/', mail: 'friend:f1', from: 'Buy now' });
  assert.equal(messages.length, 3);
  assert(!JSON.stringify(messages[2]).includes('Buy now'));
  prefs.socialInvites = false;
  await sendBuddyPush('me', { type: 'buddy_invite', path: '/', mail: 'buddy:b1', from: 'Dana' });
  assert.equal(messages.length, 3);
  delete prefs.friendGifts;
  const sticker = { type: 'friend_sticker', path: '/', mail: 'gift:s1', from: 'Dana' };
  await sendBuddyPush('me', sticker);
  await sendBuddyPush('me', sticker);
  assert.equal(messages.length, 4);
  t.mock.timers.tick(31 * MINUTE);
  await sendBuddyPush('me', sticker);
  assert.equal(messages.length, 5);
});

test('friend mail waits out quiet hours and focus, then arrives once as a single note', async t => {
  reset();
  t.mock.timers.enable({ apis: ['Date'], now: now + 5 * HOUR });
  const gift = { type: 'friend_gift', path: '/', mail: 'gift:g1', from: 'Dana' };
  const invite = { type: 'buddy_invite', path: '/', mail: 'buddy:b1', from: 'Noam' };
  await sendBuddyPush('me', gift);
  await sendBuddyPush('me', invite);
  await sendBuddyPush('me', { ...invite, mail: 'buddy:expired' });
  await sweep();
  assert.equal(messages.length, 0);
  assert.equal(prefs.socialQueue.length, 3);
  t.mock.timers.tick(10.5 * HOUR);
  await sweep();
  await sweep();
  assert.equal(messages.length, 1);
  assert.equal(messages[0].data.type, 'pond_mail');
  assert.match(messages[0].notification.body, /^2 things/);

  reset();
  extra.activeFrogodoroTimer = { status: 'running', endsAt: new Date(Date.now() + 25 * MINUTE).toISOString() };
  await sendBuddyPush('me', gift);
  assert.equal(messages.length, 0);
  extra = {};
  await sweep();
  assert.equal(messages[0].notification.title, 'A gift from Dana');

  reset();
  prefs.socialQueue = [{ ...gift, at: new Date(Date.now() - HOUR) }];
  prefs.lastActiveAt = new Date(Date.now() - 30 * MINUTE);
  await sweep();
  assert.equal(messages.length, 0);
  assert.equal(prefs.socialQueue, undefined);
});

test('web service worker handles automatic and manual notifications once and rejects external paths', async () => {
  let click, background, url;
  const self = { location: new URL('https://test.invalid/sw?apiKey=fake'), addEventListener: (kind, cb) => { click = cb; } };
  const clients = { matchAll: async () => [], openWindow: async dest => { url = dest; } };
  const firebase = { initializeApp() {}, messaging: () => ({ onBackgroundMessage(cb) { background = cb; } }) };
  vm.runInNewContext(readFileSync(new URL('../public/firebase-messaging-sw.js', import.meta.url), 'utf8'),
    { self, clients, URL, URLSearchParams, firebase, importScripts() { assert(click); } });
  background({ notification: { title: 'automatic' }, data: { type: 'streak_saver' } });
  async function openWeb(data) {
    let wait;
    url = null;
    click({ notification: { data, close() {} }, stopImmediatePropagation() {}, waitUntil(p) { wait = p; } });
    await wait;
    return url;
  }
  const meta = { visit: 'abc', path: '/shop?item=hat', type: 'wishlist_deal' };
  assert.match(await openWeb({ FCM_MSG: { data: meta } }), /shop\?item=hat#notification=abc/);
  assert.equal(await openWeb({ ...meta, path: '//unsafe.invalid' }), null);
});
