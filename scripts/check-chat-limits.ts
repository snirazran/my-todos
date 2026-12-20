import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { takeProviderSlot } from '../src/lib/requestWindow';
import { allowChatEdit, allowTaskCreation, chatJson, writeCost } from '../src/lib/chatLimits';

type Filter = { _id: string; $and: { $or: [Record<string, { $exists: boolean }>, Record<string, { $lte: Date }>] }[] };
type Update = { $push: { hits: { $each: Date[]; $slice: number; $sort: number } }; $max: { expiresAt: Date } };

// Stand in for the database below Mongoose, exercising the actual cast filter
// and update without opening a connection or touching an account.
async function check() {
  const collection = mongoose.models.RequestWindow.collection;
  const original = collection.updateOne;
  const clock = Date.now;
  const windows = new Map<string, Date[]>();
  let now = clock();
  Date.now = () => now;
  Reflect.set(collection, 'updateOne', async (query: Filter, update: Update, options: { upsert: boolean }) => {
    assert.equal(options.upsert, true);
    const hits = windows.get(query._id) ?? [];
    for (const { $or: [absent, cutoff] } of query.$and) {
      const [field] = Object.keys(cutoff);
      assert.equal(absent[field].$exists, false);
      const hit = hits[Number(field.split('.')[1])];
      if (hit && hit > cutoff[field].$lte) throw Object.assign(new Error('Full'), { code: 11000 });
    }
    const { $each, $slice, $sort } = update.$push.hits;
    assert.equal($sort, -1);
    assert.ok(update.$max.expiresAt.getTime() > now);
    windows.set(query._id, [...$each, ...hits].slice(0, $slice));
    return { matchedCount: 1 };
  });
  try {
    const burst = async (feature: string) =>
      (await Promise.all(Array.from({ length: 60 }, () => takeProviderSlot('test', feature, 40)))).filter(Boolean).length;
    assert.equal(await burst('chat'), 12);
    assert.equal(await burst('voice'), 6);
    assert.equal(await takeProviderSlot('another', 'chat', 40), true);
    now += 59999;
    assert.equal(await takeProviderSlot('test', 'chat', 40), false);
    for (const expected of [12, 12, 4, 0]) {
      now += 60000;
      assert.equal(await burst('chat'), expected);
    }
    now += 86400000;
    assert.equal(await burst('chat'), 12);
    const dates = ['2026-12-20', '2026-12-21'];
    assert.equal(writeCost({ repeat: 'backlog', dates }), 3);
    assert.equal(writeCost({ repeat: 'this-week', dates, days: [-1] }), 3);
    assert.equal(writeCost({ repeat: 'weekly', days: [0, 2, 5] }), 3);
    assert.equal(writeCost({ repeatRule: {}, dates }), 1);
    assert.equal(await allowTaskCreation('test', Array(50).fill({ dates, repeat: 'this-week' })), true);
    assert.equal(await allowTaskCreation('test', [{}]), false);
    const edits = await Promise.all(Array.from({length: 40}, () => allowChatEdit('test')));
    assert.equal(edits.filter(Boolean).length, 30);
    const request = (text: string) => new Request('http://localhost', { method: 'POST', body: JSON.stringify({text}) });
    assert.deepEqual(await chatJson(request('Meeting')), { text: 'Meeting' });
    assert.equal(await chatJson(request('a'.repeat(33000))), null);
    console.log('Simulated rolling limits, cast MongoDB updates, task counts and request bounds passed');
  } finally {
    Date.now = clock;
    Reflect.set(collection, 'updateOne', original);
  }
}
void check();
