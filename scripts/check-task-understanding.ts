import assert from 'node:assert/strict';
import Anthropic from '@anthropic-ai/sdk';
import { chatInput, chatRequest, readAnswer } from '../src/lib/chatInterpret';
import { main } from './task-understanding/cases';
import { combos } from './task-understanding/combos';
import { fresh } from './task-understanding/fresh';
import { human } from './task-understanding/human';
import { rough, unseen } from './task-understanding/rough';
import { problems, readLocally, readWithModel } from './task-understanding/score';
import { friends, today, type Case } from './task-understanding/cases';
import { adopt, respond, review, unsureTurn } from '../src/components/ui/quick-add/chat/conversation';
import { needsModel } from '../src/components/ui/quick-add/chat/natural';

const verbose = process.argv.includes('--verbose');
const only = process.argv.find((arg) => arg.startsWith('--set='))?.slice(6);
const sets = ([['main', main], ['fresh', fresh], ['human', human], ['rough', rough], ['unseen', unseen], ['combos', combos()]] as [string, Case[]][])
  .filter(([name]) => !only || only.split(',').includes(name));
let silent = 0;
for (const [name, cases] of sets) {
  const rows = cases.map((item) => ({ item, ...readLocally(item) }));
  const count = (test: (row: (typeof rows)[number]) => boolean) => rows.filter(test).length;
  const missed = rows.filter((row) => row.wrong.length && !row.paid);
  silent += missed.length;
  console.log(
    `${name}: ${rows.length} messages | right without AI ${count((r) => !r.wrong.length && !r.paid)}` +
      ` | right, but sent to AI ${count((r) => !r.wrong.length && r.paid)}` +
      ` | left for AI ${count((r) => !!r.wrong.length && r.paid)}` +
      ` | wrong and never checked ${missed.length}`,
  );
  for (const row of name === 'combos' ? missed.slice(0, 25) : rows)
    if (row.wrong.length ? verbose || !row.paid : verbose && row.paid)
      console.log(
        `  ${row.wrong.length ? (row.paid ? 'AI  ' : 'MISS') : 'PAID'} [${row.item.group}] ${JSON.stringify(row.item.text)}` +
          (row.wrong.length ? ' -> ' + row.wrong.join('; ') : ''),
      );
}

function guards() {
  const facts = { now: today, weekend: [5, 6], friends };
  const goal = { title: 'פגישה', date: '2026-12-17', time: '', days: [] as number[], reminder: 'none' as const };
  const judge = (text: string, patch: object, count = 1) => {
    const next = respond([], text, undefined, facts);
    const goals = Array.from({ length: count }, () => ({ ...goal, ...patch }));
    return adopt(next, { action: 'add', reply: '', goals } as never, undefined, facts).slice(-1)[0];
  };
  const say = 'נראה לי שמחר יש פגישה';
  assert.ok(!judge(say, {}).proposal);
  assert.ok(judge(say, { time: '09:00' }).proposal, 'invented time');
  assert.ok(judge(say, { reminder: '10m', time: '10:00' }).proposal, 'invented reminder');
  assert.ok(judge(say, { days: [1] }).proposal, 'invented repeat');
  assert.ok(judge(say + ' ב-14:30', {}).proposal, 'dropped clock');
  assert.ok(!judge(say + ' ב-14:30', { time: '14:30' }).proposal);
  assert.ok(!judge(say + ' מ-10:00 עד 11:00', { time: '10:00' }).proposal);
  assert.equal(judge(say + ' עם דנה', { invite: 'דנה' }).invite?.friendId, 'u1');
  assert.equal(judge(say + ', תזמין את משה', { invite: 'משה' }).invite?.step, 'link');
  assert.equal(judge(say + ' כל חודש', { repeat: 'monthly' }).goals[0].every?.freq, 'monthly');
  const offline = respond([], 'נראה לי שכדאי שאתקשר לרואה חשבון ביום ראשון', undefined, facts);
  assert.ok(unsureTurn(offline) && review(offline).slice(-1)[0].proposal);
  const clear = respond([], 'לקנות חלב מחר ולהתקשר לאמא ביום ראשון', undefined, facts);
  assert.ok(!unsureTurn(clear) && !needsModel(clear[0].text, [], clear));
  const at = (text: string, patch: object) => {
    const next = respond([], text, undefined, facts);
    return adopt(next, { action: 'add', reply: '', goals: [{ ...goal, title: 'משימה', ...patch }] } as never, undefined, facts).slice(-1)[0];
  };
  assert.ok(at('להגיע ב8 לעבודה מחר ולא ב9', { time: '09:00' }).proposal, 'dropped hour');
  assert.ok(at('להכין מצגת לישיבה של יום ראשון', {}).proposal, 'dropped day');
  assert.ok(at('להתקשר לבנק לפני 5', {}).proposal, 'dropped number');
  assert.ok(at('יום ב טיפול בשש ולצאת בחמש', { date: '2026-12-21', time: '18:00' }).proposal, 'dropped spoken hour');
  assert.ok(!at('טכנאי מזגנים מגיע מחר בין 8 ל12', { time: '08:00' }).proposal);
  assert.ok(at('כדורגל עם יוסי ועומר שבת', { title: 'לשחק כדורגל', date: '2026-12-19' }).proposal, 'dropped friend');
  assert.ok(at('ספר ראשון ב4', { title: 'ספר ראשון', date: '2026-12-16', time: '16:00' }).proposal, 'day left in title');
  assert.ok(at('tuesday: school play 5pm, wed: dentist 10am', { date: '2026-12-16', time: '10:00' }).proposal, 'named day read as today');
  assert.ok(at('אנטיביוטיקה כל 8 שעות', { title: 'לקחת אנטיביוטיקה', date: '2026-12-16', notes: 'כל 8 שעות' }).proposal, 'dropped interval');
  for (const text of ['סתם בודק', 'ok cool', 'לא צריך כלום']) {
    const chat = respond([], text, undefined, facts);
    const turn = adopt(chat, { action: 'clarify', question: 'goal', reply: '', goals: [] } as never, undefined, facts).slice(-1)[0];
    assert.ok(!turn.goals.length || turn.proposal, text);
  }
  console.log('Model answers that add or drop details are shown for review first');
}
guards();

async function live() {
  const everything = process.argv.includes('--all');
  const cases: Case[] = sets.filter(([name]) => name !== 'combos').flatMap(([, cases]) => cases).filter((item) => everything || readLocally(item).paid);
  const client = new Anthropic({ maxRetries: 2, timeout: 30_000 });
  let input = 0;
  let output = 0;
  let wrong = 0;
  let asked = 0;
  let saved = 0;
  const queue = cases.slice();
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const local = readLocally(item);
      const body = chatInput.parse({
        text: item.text, dictated: item.voice, today: '2026-12-16', weekday: 'Wednesday',
        localTime: '10:00', weekend: [5, 6], multiple: false, more: false,
      });
      const request = chatRequest(JSON.stringify(body));
      const message = await client.messages.create(request);
      input += message.usage.input_tokens;
      output += message.usage.output_tokens;
      const answer = readAnswer(message, body.today, undefined, item.text);
      const turn = answer ? readWithModel(local.next, answer as never)
        : unsureTurn(local.next) ? review(local.next).slice(-1)[0] : local.turn;
      const issues = problems(item, turn);
      if (turn.proposal) asked += 1;
      if (!issues.length) continue;
      wrong += 1;
      if (turn.goals.length && !turn.proposal) saved += 1;
      console.log(`  AI [${item.group}] ${JSON.stringify(item.text)} -> ${answer ? answer.action : 'no answer'}${turn.proposal ? ' (asked first)' : turn.goals.length ? ' (saved)' : ' (question)'}; ${issues.join('; ')}`);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  console.log(`live: ${cases.length} messages sent | right ${cases.length - wrong} | different but asked ${wrong - saved} | different and saved ${saved} | asked first ${asked} | ${input} tokens in, ${output} out`);
}

if (process.argv.includes('--live')) live().catch((error) => { console.error(error); process.exit(1); });
else if (silent) process.exit(1);
