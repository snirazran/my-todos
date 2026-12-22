// Offline integration check. Run with Node 24 and a local mongod binary.
// Never use the app's connection string, real accounts, analytics or push.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { randomBytes } = require('node:crypto');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ts = require('typescript');
const mongoose = require('mongoose');
const root = path.resolve(__dirname, '../src');
const loaded = new Map();
const pushes = [];
const mocks = {
  '@/lib/buddy/push': { sendBuddyPush: async (to, push) => { pushes.push({ to, ...push }); } },
  '@/lib/mongoose': { default: async () => mongoose, __esModule: true },
  '@/lib/taskSync': { notifyFriendUpdate: async () => {} },
  '@/lib/analytics/server': { recordAnalyticsEvent: async () => {} },
  '@/lib/room/conceptServer': { roomConceptFor: () => true },
};
function load(name, dir = root) {
  if (Object.hasOwn(mocks, name)) return mocks[name];
  if (!name.startsWith('.') && !name.startsWith('@/')) return require(name);
  const base = name.startsWith('@/') ? path.join(root, name.slice(2)) : path.resolve(dir, name);
  if (base.endsWith('.json')) return require(base);
  if (loaded.has(base)) return loaded.get(base);
  const out = {};
  loaded.set(base, out);
  const js = ts.transpileModule(fs.readFileSync(base + '.ts', 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  new Function('exports', 'require', js)(out, id => load(id, path.dirname(base)));
  return out;
}
const { STICKERS, dailyStickers, STICKER_LIFETIME: day } = load('@/lib/friends/gifts');
test('daily rotation, midnight, tier mix and full coverage', () => {
  assert.equal(new Set(STICKERS.map(s => s.id)).size, 72);
  assert.equal(STICKERS.filter(s => s.plus).length, 36);
  const ids = new Set();
  let previous = [];
  for (let i = 0; i < 600; i++) {
    const { stickers, endsAt } = dailyStickers(i * day);
    assert.equal(endsAt, (i + 1) * day);
    assert.deepEqual(stickers, dailyStickers(endsAt - 1).stickers);
    assert.equal(stickers.length, 6);
    assert.equal(stickers.filter(s => s.plus).length, 3);
    assert.ok(stickers.every(s => !previous.includes(s)));
    previous = stickers;
    stickers.forEach(s => ids.add(s.id));
    if (i % 12 === 11) { assert.equal(ids.size, 72); ids.clear(); }
  }
});

const windowsMongo = 'C:/Program Files/MongoDB/Server/6.0/bin/mongod.exe';
const mongod = process.env.MONGOD_BINARY || (fs.existsSync(windowsMongo) ? windowsMongo : 'mongod');
test('isolated gift purchases, claims, stickers, expiry and link races', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'frogress-gift-test-'));
  const db = spawn(mongod, ['--dbpath', dir, '--port', '0', '--bind_ip', '127.0.0.1', '--wiredTigerCacheSizeGB', '0.25'],
    { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(async () => {
    await mongoose.disconnect();
    db.kill();
    if (db.exitCode === null && db.signalCode === null && db.pid) await new Promise(resolve => db.once('exit', resolve));
    if (path.dirname(dir) === os.tmpdir() && path.basename(dir).startsWith('frogress-gift-test-')) {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
    }
  });
  const port = await new Promise((resolve, reject) => {
    let log = '';
    const timeout = setTimeout(() => reject(new Error(log.slice(-600))), 15000);
    db.on('error', reject);
    db.on('exit', () => { clearTimeout(timeout); reject(new Error(log.slice(-600))); });
    db.stdout.on('data', chunk => {
      log = (log + chunk).slice(-5000);
      const match = log.match(/Waiting for connections.*?"port":(\d+)/);
      if (match) { clearTimeout(timeout); resolve(Number(match[1])); }
    });
  });
  assert.ok(port > 0);
  await mongoose.connect('mongodb://127.0.0.1:' + port + '/gift_test');
  const { default: User } = load('@/lib/models/User');
  const { createFriendship } = load('@/lib/friends/code');
  const { sendGift, openGift, giftInbox, pinSticker, loadGiftShop, cancelGiftLink, thankForGift } = load('@/lib/friends/giftServer');
  const uid = () => randomBytes(16).toString('hex');
  await User.create(['a','b','c'].map(id => ({ _id: id, name: id, wardrobe: { flies: id === 'a' ? 10000 : 0 } })));
  await createFriendship('a', 'b', 'code');
  const get = id => User.findById(id).lean();
  const shop = await loadGiftShop('a', 'UTC');
  const order = (item, to = 'b') => ({ to, requestId: uid(), timezone: 'UTC',
    itemId: item.id, kind: item.kind ?? 'sticker', price: item.price ?? 0 });
  const outfit = shop.items.find(i => i.kind === 'item');
  const chair = shop.items.find(i => i.kind === 'furniture');
  assert.ok(outfit && chair);
  await assert.rejects(sendGift('a', order(outfit, 'c')), /friends/);
  await assert.rejects(sendGift('a', { ...order(outfit), price: 0 }), /price/);
  await assert.rejects(sendGift('b', order(outfit, 'a')), /flies/);
  const { stickers } = dailyStickers();
  const stale = STICKERS.find(s => !stickers.includes(s));
  await assert.rejects(sendGift('a', { ...order(outfit), stickerId: stickers[3].id }), /Plus/);
  await assert.rejects(sendGift('a', { ...order(outfit), stickerId: stale.id }), /today/);
  const purchase = { ...order(outfit), note: 'So proud of you', stickerId: stickers[0].id };
  await Promise.all([sendGift('a', purchase), sendGift('a', purchase)]);
  const inbox = await giftInbox('b');
  assert.equal(inbox.incoming.length, 1);
  assert.equal(inbox.incoming[0].note, undefined);
  const id = inbox.incoming[0].id;
  assert.equal((await get('a')).wardrobe.flies, 10000 - outfit.price);
  assert.ok(!(await get('a')).pondParcels);
  await assert.rejects(openGift('c', id, false), /someone else/);
  assert.deepEqual(await openGift('b', id, true), { from: 'a' });
  await assert.rejects(thankForGift('b', id, stickers[1].id, 'Thank you!'), /unavailable/);
  const opens = await Promise.allSettled([openGift('b', id, false), openGift('b', id, false)]);
  const reveal = opens.find(result => result.status === 'fulfilled').value;
  assert.equal(reveal.from, 'a');
  assert.equal(reveal.note, purchase.note);
  assert.equal(reveal.contents.id, outfit.id);
  assert.equal(reveal.attachedSticker.id, purchase.stickerId);
  assert.equal((await giftInbox('b')).stickers.length, 1);
  assert.equal((await giftInbox('b')).stickers[0].note, purchase.note);
  assert.equal((await giftInbox('b')).stickers[0].from, 'a');
  assert.ok(!(await giftInbox('b')).pin);
  await pinSticker('b', id, false);
  assert.equal((await giftInbox('b')).pin.sticker, purchase.stickerId);
  assert.ok(!(await get('b')).pondReplies);
  await assert.rejects(thankForGift('c', id, stickers[1].id, 'Thank you!'), /unavailable/);
  await assert.rejects(thankForGift('b', id, stickers[3].id, 'Thank you!'), /Plus/);
  await assert.rejects(thankForGift('b', id, stale.id, 'Thank you!'), /today/);
  await assert.rejects(thankForGift('b', id, stickers[1].id, 'unknown'), /note/);
  const replies = await Promise.allSettled([0, 1].map(() => thankForGift('b', id, stickers[1].id, 'I love it!')));
  assert.equal(replies.filter(r => r.status === 'fulfilled').length, 1);
  const thanks = (await giftInbox('a')).incoming;
  assert.equal(thanks.length, 1);
  assert.equal(thanks[0].from, 'b');
  assert.equal(thanks[0].thankYouNote, 'I love it!');
  assert.equal(thanks[0].sticker.id, stickers[1].id);
  await openGift('a', thanks[0].id, false, true);
  assert.equal((await giftInbox('a')).pin.sticker, stickers[1].id);
  assert.equal((await giftInbox('a')).stickers[0].note, 'I love it!');
  await assert.rejects(thankForGift('a', thanks[0].id, stickers[1].id, 'Thank you!'), /unavailable/);
  assert.equal((await get('b')).wardrobe.flies, 0);
  assert.equal((await get('b')).wardrobe.inventory[outfit.id], 1);
  await assert.rejects(sendGift('a', order(outfit)), /already/);
  await User.updateOne({ _id: 'a' }, { $set: { premiumUntil: new Date(Date.now() + day) } });
  const link = await sendGift('a', { ...order(chair, null), note: 'Just because', stickerId: stickers[3].id });
  await User.updateOne({ _id: 'a' }, { $unset: { premiumUntil: '' } });
  assert.equal((await giftInbox('a')).links[0].id, link.id);
  await assert.rejects(openGift('a', link.id, false), /Share/);
  const race = await Promise.allSettled(['b','c'].map(u => openGift(u, link.id, false)));
  assert.equal(race.filter(r => r.status === 'fulfilled').length, 1);
  const linked = race.find(result => result.status === 'fulfilled').value;
  assert.equal(linked.note, 'Just because');
  assert.equal(linked.from, 'a');
  assert.equal(linked.contents.id, chair.id);
  const winner = race[0].status === 'fulfilled' ? 'b' : 'c';
  assert.equal(linked.attachedSticker.id, stickers[3].id);
  await User.updateOne({ _id: winner }, { $set: { premiumUntil: new Date(Date.now() + day) } });
  await thankForGift(winner, link.id, stickers[4].id, 'You made my day!');
  const reply = (await giftInbox('a')).incoming[0];
  assert.equal(reply.from, winner);
  assert.equal(reply.sticker.id, stickers[4].id);
  assert.equal(reply.thankYouNote, 'You made my day!');
  assert.equal((await get(winner)).room.inventory[chair.id], 1);
  await assert.rejects(cancelGiftLink('a', link.id));
  const cancelled = await sendGift('a', order(chair, null));
  await cancelGiftLink('a', cancelled.id);
  await assert.rejects(cancelGiftLink('a', cancelled.id));
  await assert.rejects(openGift('b', cancelled.id, false));
  await assert.rejects(sendGift('a', order(stickers[3])), /Plus/);
  await assert.rejects(sendGift('a', order(STICKERS.find(s => !stickers.includes(s)))), /today/);
  await User.updateOne({ _id: 'a' }, { $set: { premiumUntil: new Date(Date.now() + day) } });
  const premium = await sendGift('a', order(stickers[3]));
  await openGift('b', premium.id, false, true);
  assert.equal((await giftInbox('b')).pin.id, premium.id);
  assert.equal((await giftInbox('b')).friendsPin.id, premium.id);
  await pinSticker('b', id, false, 'friends');
  await pinSticker('b', premium.id, true, 'friends');
  const split = await giftInbox('b');
  assert.equal(split.pin.id, premium.id);
  assert.equal(split.friendsPin.id, id);
  await pinSticker('b', id, true, 'friends');
  assert.equal((await giftInbox('b')).friendsPin, undefined);
  assert.equal((await giftInbox('b')).pin.id, premium.id);
  await User.updateOne({ _id: 'b' }, { $set: { pondPin: split.friendsPin } });
  await pinSticker('b', premium.id, false, 'home');
  assert.deepEqual((await giftInbox('b')).friendsPin, split.friendsPin);
  await pinSticker('b', id, true, 'friends');
  assert.equal((await giftInbox('b')).friendsPin, undefined);
  assert.equal((await giftInbox('b')).pin.id, premium.id);
  await assert.rejects(pinSticker('a', premium.id, false, 'friends'), /expired/);
  const privateSticker = await sendGift('a', order(stickers[1]));
  await openGift('b', privateSticker.id, false, true, 'home');
  assert.equal((await giftInbox('b')).pin.id, privateSticker.id);
  assert.equal((await giftInbox('b')).friendsPin, undefined);
  const publicSticker = await sendGift('a', { ...order(stickers[2]), note: 'You’ve got this!' });
  assert.equal((await giftInbox('b')).incoming.find(s => s.id === publicSticker.id).note, 'You’ve got this!');
  await openGift('b', publicSticker.id, false, true, 'friends');
  assert.equal((await giftInbox('b')).pin.id, privateSticker.id);
  assert.equal((await giftInbox('b')).friendsPin.id, publicSticker.id);
  const received = (await giftInbox('b')).stickers;
  assert.equal(received.find(s => s.id === publicSticker.id).note, 'You’ve got this!');
  assert.equal(received.find(s => s.id === privateSticker.id).note, undefined);
  assert.deepEqual(Object.keys((await giftInbox('b')).friendsPin).sort(), ['expiresAt', 'id', 'sticker']);
  const book = (await User.findById('b').select('+stickerBook').lean()).stickerBook;
  assert.equal(book[stickers[1].id].count, 1);
  assert.equal(book[stickers[2].id].count, 1);
  assert.equal(typeof book[stickers[2].id].from, 'string');
  const free = await sendGift('b', order(stickers[0], 'a'));
  await openGift('a', free.id, false);
  const saved = (await giftInbox('a')).stickers[0];
  assert.ok(saved.expiresAt > Date.now() + day - 2000);
  await pinSticker('a', saved.id, false);
  assert.equal((await giftInbox('a')).pin.expiresAt, saved.expiresAt);
  await pinSticker('a', saved.id, true);
  assert.ok(!(await giftInbox('a')).pin);
  await User.updateOne({ _id: 'a' }, { $set: { 'pondStickers.$[].expiresAt': Date.now() - 1 } });
  await assert.rejects(pinSticker('a', saved.id, false), /expired/);
  assert.equal((await giftInbox('a')).stickers.length, 0);
  assert.equal((await get('a')).wardrobe.flies, 10000 - chair.price - outfit.price);
  const pushed = (type, mail) => pushes.filter(p => p.type === type && p.mail === 'gift:' + mail);
  assert.deepEqual(pushed('friend_gift', id), [{ to: 'b', type: 'friend_gift', path: '/', mail: 'gift:' + id, from: 'a' }]);
  assert.equal(pushed('friend_thanks', thanks[0].id)[0].to, 'a');
  assert.equal(pushed('friend_sticker', premium.id)[0].to, 'b');
  assert.ok(!pushes.some(p => p.mail === 'gift:' + link.id || p.mail === 'gift:' + cancelled.id));
});
