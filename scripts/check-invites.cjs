// Offline integration check. Run with Node 24 and a local mongod binary (MONGOD_BINARY).
// Never use the app's connection string, real accounts, analytics or push.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ts = require('typescript');
const mongoose = require('mongoose');
const root = path.resolve(__dirname, '../src');
const loaded = new Map();
let user = '';
const HATS = ['hat_one', 'hat_two', 'hat_three', 'hat_new', 'welcome'];
const byId = Object.fromEntries(HATS.map((id, riveIndex) => [id, { id, name: id, slot: 'hat', rarity: 'rare', riveIndex }]));
const quiet = async () => {};
const mocks = {
  'next/server': { NextResponse: { json: (body, init) => ({ body, status: init?.status ?? 200 }) } },
  '@/lib/auth': { requireUserId: async () => user },
  '@/lib/mongoose': { default: async () => mongoose, __esModule: true },
  '@/lib/skins/getCatalog': { getFullCatalog: async () => Object.values(byId), buildById: () => byId },
  '@/lib/friends/code': { createFriendship: quiet },
  '@/lib/friends/indices': { equippedToIndices: () => ({}) },
  '@/lib/taskSync': { notifyFriendsChanged: quiet, notifyFriendUpdate: quiet },
  '@/app/api/tasks/route': { createTasksForUser: quiet },
  '@/lib/buddy/bond': {},
  '@/lib/buddy/push': { sendBuddyPush: quiet },
  '@/lib/quests/metrics': { bumpQuestMetric: quiet },
  '@/lib/analytics/server': { recordAnalyticsEvent: quiet },
};
function load(name, dir = root) {
  if (Object.hasOwn(mocks, name)) return mocks[name];
  if (!name.startsWith('.') && !name.startsWith('@/')) return require(name);
  const base = name.startsWith('@/') ? path.join(root, name.slice(2)) : path.resolve(dir, name);
  if (loaded.has(base)) return loaded.get(base);
  const out = {};
  loaded.set(base, out);
  const file = fs.existsSync(base + '.ts') ? base + '.ts' : fs.existsSync(base + '.tsx') ? base + '.tsx' : path.join(base, 'index.ts');
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  new Function('exports', 'require', js)(out, (id) => load(id, path.dirname(file)));
  return out;
}

test('invite prizes match what the inviter really received', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'frogress-invite-test-'));
  const db = spawn(process.env.MONGOD_BINARY || 'mongod', ['--dbpath', dir, '--port', '0', '--bind_ip', '127.0.0.1', '--wiredTigerCacheSizeGB', '0.25'],
    { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(async () => {
    await mongoose.disconnect();
    db.kill();
    if (db.exitCode === null && db.signalCode === null && db.pid) await new Promise((resolve) => db.once('exit', resolve));
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  });
  const port = await new Promise((resolve, reject) => {
    let log = '';
    const timeout = setTimeout(() => reject(new Error(log.slice(-600))), 15000);
    db.on('error', reject);
    db.on('exit', () => { clearTimeout(timeout); reject(new Error(log.slice(-600))); });
    db.stdout.on('data', (chunk) => {
      log = (log + chunk).slice(-5000);
      const match = log.match(/Waiting for connections.*?"port":(\d+)/);
      if (match) { clearTimeout(timeout); resolve(Number(match[1])); }
    });
  });
  await mongoose.connect(`mongodb://127.0.0.1:${port}/invite_test`);
  const { default: User } = load('@/lib/models/User');
  const { default: Referral } = load('@/lib/models/Referral');
  const { default: Config } = load('@/lib/models/InviteConfig');
  const claimRoute = load('@/app/api/invite/claim/route');
  const statusRoute = load('@/app/api/invite/status/route');
  const { inviteSteps } = load('@/components/ui/invite/inviteTypes');

  const setPrizes = (prizes) => Config.findOneAndUpdate({ key: 'singleton' }, { $set: { key: 'singleton', giftOptions: [{ id: 'g', name: 'Welcome', itemId: 'welcome' }],
    rewards: prizes.map((prize, i) => ({ tier: prize.tier ?? i + 1, label: `${i + 1}`, itemId: null, flies: 0, rewards: [prize.item ? { type: 'ITEM', itemId: prize.item } : { type: 'FLIES', amountMode: 'fixed', amount: prize.flies }] })) } }, { upsert: true });
  let count = 0;
  const person = async (id, inventory = {}) => { await User.create({ _id: id, name: id, wardrobe: { flies: 0, inventory } }); return id; };
  const oldFriend = (inviterId) => Referral.create({ code: `OLD${count += 1}`, inviterId, giftItemId: 'welcome', claimedByUserId: `old-${count}`, claimedAt: new Date('2026-01-01') });
  const join = async (inviterId) => {
    const code = `NEW${count += 1}`;
    await Referral.create({ code, inviterId, giftItemId: 'welcome', giftOptionId: 'g' });
    user = await person(`friend-${count}`);
    const { status, body } = await claimRoute.POST({ json: async () => ({ code }) });
    assert.equal(status, 200, body.error);
    return code;
  };
  const statusOf = async (id) => { user = id; return (await statusRoute.GET()).body; };
  const closet = async (id) => Object.fromEntries(Object.entries((await User.findById(id).lean()).wardrobe.inventory ?? {}).filter(([, n]) => n > 0));
  const more = async (id) => {
    const config = await Config.findOne({ key: 'singleton' }).lean();
    return inviteSteps(config.rewards, await statusOf(id)).map((step) => (step.got ? 'won' : step.more));
  };

  await setPrizes([{ item: 'hat_one' }, { item: 'hat_two' }, { item: 'hat_three' }]);

  await t.test('a new inviter wins one prize per friend, in order', async () => {
    await person('ana');
    assert.deepEqual(await more('ana'), [1, 2, 3]);
    await join('ana');
    assert.deepEqual(await closet('ana'), { hat_one: 1 });
    assert.deepEqual(await more('ana'), ['won', 1, 2]);
    await join('ana');
    await join('ana');
    assert.deepEqual(await closet('ana'), { hat_one: 1, hat_two: 1, hat_three: 1 });
    assert.deepEqual(await statusOf('ana'), { claimedCount: 3, pendingCount: 0, received: [1, 2, 3] });
    await join('ana');
    assert.deepEqual(await closet('ana'), { hat_one: 1, hat_two: 1, hat_three: 1 });
  });

  await t.test('friends who joined before these prizes do not count as a win', async () => {
    await person('snir');
    for (let i = 0; i < 3; i += 1) await oldFriend('snir');
    assert.deepEqual(await statusOf('snir'), { claimedCount: 3, pendingCount: 0, received: [] });
    assert.deepEqual(await more('snir'), [1, 2, 3]);
    await join('snir');
    assert.deepEqual(await closet('snir'), { hat_one: 1 });
    assert.deepEqual(await more('snir'), ['won', 1, 2]);
    await join('snir');
    await join('snir');
    assert.deepEqual(await closet('snir'), { hat_one: 1, hat_two: 1, hat_three: 1 });
    assert.deepEqual(await more('snir'), ['won', 'won', 'won']);
  });

  await t.test('an older win that is still in the closet stays won', async () => {
    await person('noa', { hat_one: 1, hat_three: 1 });
    await oldFriend('noa');
    assert.deepEqual(await more('noa'), ['won', 1, 2]);
  });

  await t.test('a prize that is traded away after a recorded win stays won', async () => {
    await User.updateOne({ _id: 'ana' }, { $set: { 'wardrobe.inventory': {} } });
    assert.deepEqual(await more('ana'), ['won', 'won', 'won']);
  });

  await t.test('gaps between prizes are kept', async () => {
    await setPrizes([{ item: 'hat_one' }, { item: 'hat_two', tier: 3 }]);
    await person('gil');
    await join('gil');
    assert.deepEqual(await more('gil'), ['won', 2]);
    await join('gil');
    assert.deepEqual(await closet('gil'), { hat_one: 1 });
    await join('gil');
    assert.deepEqual(await closet('gil'), { hat_one: 1, hat_two: 1 });
  });

  await t.test('fly prizes are paid once, also for older friends', async () => {
    await setPrizes([{ flies: 10 }, { flies: 25 }, { item: 'hat_new' }]);
    await person('lee');
    await oldFriend('lee');
    assert.deepEqual(await more('lee'), ['won', 1, 2]);
    await join('lee');
    assert.equal((await User.findById('lee').lean()).wardrobe.flies, 25);
    assert.deepEqual(await more('lee'), ['won', 'won', 1]);
    await join('lee');
    assert.deepEqual(await closet('lee'), { hat_new: 1 });
  });
});
