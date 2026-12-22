import assert from 'node:assert/strict';
import { readSmartTags, requestSmartTags } from '../src/lib/tags/smartTagModel';
import {
  cleanTagName,
  goalKey,
  goalsNeededForNewTag,
  nextTagColor,
  parseSmartTagAnswer,
  planSmartTags,
  smartTagContent,
  tagKey,
  type SmartTagAnswer,
  type SmartTagInput,
} from '../src/lib/tags/smartTags';

const reply = (...goals: Partial<SmartTagAnswer['goals'][number]>[]): SmartTagAnswer => ({
  goals: goals.map((goal, index) => ({
    ref: 'G' + (index + 1), about: '', tag: 'none', fit: 'clear', newName: '', related: [], ...goal,
  })),
});
const input = (tags: string[], goals: string[], untagged: string[] = [], avoid: string[] = []): SmartTagInput => ({
  tags: tags.map((name, index) => ({ ref: 'T' + (index + 1), id: 'id-' + name, name, examples: [] })),
  recentUntagged: untagged.map((text, index) => ({ ref: 'U' + (index + 1), text })),
  avoid,
  goals: goals.map((text, index) => ({ ref: 'G' + (index + 1), text })),
});

function checkRules() {
  assert.equal(goalKey('  לִקְנוֹת חלב! '), 'לקנות חלב');
  assert.equal(tagKey('Errands'), tagKey('errand'));
  assert.equal(tagKey('fitness'), 'fitness');
  assert.equal(cleanTagName('🏋️ #Health '), 'Health');
  assert.equal(cleanTagName('A name that is far too long'), '');
  assert.equal(parseSmartTagAnswer('{"goals":[{}]}'), null);
  assert.deepEqual([0, 3, 4, 11, 12].map(goalsNeededForNewTag), [1, 1, 2, 2, 3]);
  assert.notEqual(nextTagColor([]), nextTagColor([nextTagColor([])]));

  const two = input(['Health', 'Home'], ['Dentist', 'Fix the tap']);
  assert.deepEqual(planSmartTags(two, reply({ tag: 'T1' }, { tag: 'T2', fit: 'loose' }), 5), {
    existing: [{ ref: 'G1', tagId: 'id-Health' }], created: [],
  });
  assert.deepEqual(
    planSmartTags(two, reply({ tag: 'T9' }, { ref: 'G7', tag: 'T1' }), 5),
    { existing: [], created: [] },
  );
  assert.deepEqual(planSmartTags(two, reply({ tag: 'new', newName: 'health' }), 5).existing, [
    { ref: 'G1', tagId: 'id-Health' },
  ]);
  const plan = planSmartTags(
    two, reply({ tag: 'new', newName: 'Work' }, { tag: 'new', newName: 'work' }), 5,
  );
  assert.deepEqual(plan.created, [{ name: 'Work', goals: ['G1', 'G2'], related: [] }]);
  assert.equal(planSmartTags(two, reply({ tag: 'new', newName: 'Work' }), 0).created.length, 0);

  const many = input(['A1', 'B1', 'C1', 'D1'], ['Exam'], ['Read chapter 3', 'Buy milk'], ['Work']);
  const alone = reply({ tag: 'new', newName: 'Studies' });
  assert.equal(planSmartTags(many, alone, 5).created.length, 0);
  const joined = reply({ tag: 'new', newName: 'Studies', related: ['U1', 'U1', 'U8'] });
  assert.deepEqual(planSmartTags(many, joined, 5).created, [
    { name: 'Studies', goals: ['G1'], related: ['U1'] },
  ]);
  const deleted = reply({ tag: 'new', newName: 'work', related: ['U1'] });
  assert.equal(planSmartTags(many, deleted, 5).created.length, 0);
  const locked = [...many.tags, { id: 'id-Studies', name: 'Studies' }];
  assert.deepEqual(planSmartTags(many, joined, 5, locked), { existing: [], created: [] });
  console.log('Smart tag rules passed');
}

type Case = [goal: string, expected: string[], notes?: string];
const people: { name: string; tags: Record<string, string[]>; avoid?: string[]; cases: Case[] }[] = [
  {
    name: 'English tags',
    tags: {
      Work: ['Send the Q3 deck to Maya', 'Prepare sprint review'],
      Health: ['Book blood test', 'Evening run', 'Take vitamins'],
      Family: ['Pick up Noa from ballet', 'Call grandma'],
      Home: ['Fix the leaking tap', 'Vacuum the living room'],
      Money: ['Pay the electricity bill', 'Cancel the gym subscription'],
    },
    cases: [
      ['Run payroll before noon', ['Work']],
      ['Run 5k with Dan', ['Health']],
      ['Run the dishwasher', ['Home']],
      ['Physio exercises for my knee', ['Health']],
      ['Sign the permission slip for the school trip', ['Family']],
      ['Dispute the double charge on my card', ['Money']],
      ['Call the dentist to move my cleaning', ['Health']],
      ['Bring a cake for the kids’ party', ['Family']],
      ['Write feedback for the new designer', ['Work']],
      ['Descale the kettle', ['Home']],
      ['לקבוע תור לרופא עור', ['Health']],
      ['להגיש דוח שעות לבוס', ['Work']],
      ['לקחת את יובל לחוג כדורגל', ['Family']],
      ['לבדוק למה ירדו לי 300 שקל בבנק', ['Money']],
      ['asdf', ['none']],
      ['That thing from yesterday', ['none']],
    ],
  },
  {
    name: 'Hebrew tags',
    tags: {
      לימודים: ['לסכם פרק 4 בסטטיסטיקה', 'להגיש עבודה בפסיכולוגיה'],
      בית: ['לכבס מצעים', 'לתקן את הידית בארון'],
      כושר: ['אימון רגליים', 'לשחות 30 בריכות'],
      חברים: ['לארגן יום הולדת לתומר', 'קפה עם מיכל'],
    },
    avoid: ['קניות'],
    cases: [
      ['לתרגל שאלות ממבחנים קודמים', ['לימודים']],
      ['להחליף נורה במסדרון', ['בית']],
      ['לעשות 20 שכיבות סמיכה', ['כושר']],
      ['לשאול את רועי אם בא לו סרט', ['חברים']],
      ['Finish the regression homework', ['לימודים']],
      ['Stretch after swimming', ['כושר']],
      ['לקרוא את המאמר של כהן ולוי', ['לימודים']],
      ['להזמין אינסטלטור', ['בית']],
      ['לקנות מתנה לתומר', ['חברים']],
      ['לסדר את המגירה במטבח', ['בית']],
      ['בדיקה 123', ['none']],
    ],
  },
  {
    name: 'New account',
    tags: {},
    cases: [
      ['Dentist on Thursday', ['new']],
      ['להתכונן למבחן בסטטיסטיקה', ['new']],
      ['test', ['none']],
    ],
  },
];

async function checkModel() {
  const jobs = people.flatMap((person) => person.cases.map((item) => ({ person, item })));
  const misses: string[] = [];
  let failed = 0;
  let wrong = 0;
  let next = 0;
  async function worker() {
    while (next < jobs.length) {
      const { person, item: [text, expected, notes] } = jobs[next++];
      const names = Object.keys(person.tags);
      const context: SmartTagInput = {
        tags: names.map((name, index) => ({
          ref: 'T' + (index + 1), id: name, name, examples: person.tags[name],
        })),
        recentUntagged: [],
        avoid: person.avoid ?? [],
        goals: [{ ref: 'G1', text, ...(notes ? { notes } : {}) }],
      };
      const answer = await requestSmartTags(smartTagContent(context), 1)
        .then(readSmartTags)
        .catch((error: Error) => {
          console.error(error.name, error.message.slice(0, 200));
          return null;
        });
      if (!answer) {
        failed++;
        continue;
      }
      const plan = planSmartTags(context, answer, 7);
      const got = plan.existing[0]?.tagId ?? (plan.created.length ? 'new' : 'none');
      if (expected.includes(got)) continue;
      if (got !== 'none') wrong++;
      misses.push(`${person.name}: "${text}" wanted ${expected.join('/')} got ${got} ${plan.created[0]?.name ?? ''} (${answer.goals[0]?.about})`);
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  misses.forEach((miss) => console.log(miss));
  const right = jobs.length - failed - misses.length;
  console.log(`${right}/${jobs.length} right, ${wrong} wrong tags, ${failed} requests failed`);
  if (failed || right / jobs.length < 0.9) process.exitCode = 1;
}

checkRules();
if (process.argv.includes('--live')) void checkModel();
