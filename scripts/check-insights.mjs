import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

const source = new URL('../src/', import.meta.url);
registerHooks({
  resolve(name, context, next) {
    if (name.startsWith('@/')) name = new URL(name.slice(2), source).href;
    if ((name.startsWith('file:') || (context.parentURL?.startsWith(source.href) && name.startsWith('.'))) &&
        !/\.(ts|js|mjs)$/.test(name)) name += '.ts';
    return next(name, context);
  },
});

const { reportRange, buildReport } = await import('@/lib/insights/report');
const { weekCharacter } = await import('@/lib/insights/character');
const { findings, lightRepeats } = await import('@/lib/insights/patterns');
const { activeSeries, currentSchedule, futureRows, previewDates } = await import('@/lib/insights/frequency');
const { occursOnDate, habitGroupKey } = await import('@/lib/taskOccurrence');
const { weeklyFacts } = await import('@/lib/campaigns/weeklyFacts');
const { recapDue } = await import('@/lib/notifications/recap');
const { localClock } = await import('@/lib/notifications/policy');
const { publicPreferences, preferenceChange } = await import('@/lib/notifications/preferences');
const { recapNote } = await import('@/lib/notifications/frogVoice');
const { scenery } = await import('@/components/insights/scenery');
const { weeklyArt, artAt, illustrations } = await import('@/lib/insights/rotation');
const { shiftYMD } = await import('@/lib/weekStart');
const { existsSync } = await import('node:fs');
const range = reportRange('2026-12-21', 1, 7);
const report = tasks => buildReport(tasks, [{id: 'x', name: 'Private area'}], range, 'UTC');

test('closed weeks respect Sunday and Monday, year rollover and midweek reads', () => {
  assert.equal(range.from, '2026-12-14');
  assert.equal(range.to, '2026-12-20');
  assert.deepEqual(reportRange('2026-12-27', 1, 7), range);
  assert.equal(reportRange('2026-12-20', 0, 7).from, '2026-12-13');
  assert.equal(reportRange('2027-01-03', 0, 7).from, '2026-12-27');
  assert.equal(reportRange('2026-12-23', 1, 30).to, '2026-12-22');
});

test('weekly notification follows local morning and opt-outs, repeats are suppressed', () => {
  const now = new Date('2026-12-20T23:30Z');
  const mon = localClock('Australia/Sydney', now);
  const sun = localClock('Pacific/Honolulu', new Date('2026-12-20T20:00Z'));
  assert.ok(recapDue({}, mon, 1));
  assert.ok(recapDue({}, sun, 0));
  assert.ok(!recapDue({}, sun, 1));
  assert.ok(!recapDue({}, mon, 0));
  assert.ok(!recapDue({}, {...mon, minute: 720}, 1));
  assert.ok(!recapDue({}, {...mon, minute: 539}, 1));
  assert.ok(recapDue({hello: {day: mon.day, minute: 450, learned: true}}, {...mon, minute: 450}, 1));
  assert.ok(!recapDue({hello: {day: mon.day, minute: 450, learned: false}}, {...mon, minute: 450}, 1));
  for (const pref of [{weeklyRecap:false}, {progressNotes:false}, {lastRecapDay:mon.day}, {lastOptionalDay:mon.day}]) {
    assert.equal(recapDue(pref, mon, 1), false);
  }
  assert.equal(publicPreferences({progressNotes:false}).weeklyRecap, false);
  assert.deepEqual(preferenceChange('weeklyRecap', true), {'notificationPrefs.weeklyRecap':true});
});

test('art and frog voice rotate together for 27 weeks, including across New Year', () => {
  for (const uid of ['one', 'two', 'a-different-account']) {
    const weeks = Array.from({length: 54}, (_, i) => weeklyArt(uid, shiftYMD(range.from, i * 7)));
    assert.deepEqual(weeks[0], weeklyArt(uid, shiftYMD(range.from, -1)));
    assert.deepEqual(weeks.slice(0, 27), weeks.slice(27));
    assert.equal(new Set(weeks.map(w => w.cover.src)).size, 27);
    assert.equal(new Set(weeks.map(w => recapNote('Cookie', w.cover).body)).size, 27);
    for (let i=0;i<27;i++) {
      const all = weeks.slice(i, i+9).flatMap(w => Object.values(w).map(a => a.src));
      assert.equal(new Set(all).size, 27);
      const art = artAt(i);
      assert.equal(recapNote('Cookie', art).title, 'Cookie');
      assert.ok(existsSync(new URL('../public' + art.src, import.meta.url)));
    }
  }
});

test('each poster has a distinct palette, readable type and two self-contained layers', () => {
  const luminance = hex => hex.slice(1).match(/../g).reduce((sum, pair, i) => {
    const channel = parseInt(pair, 16) / 255;
    const linear = channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
    return sum + linear * [.2126, .7152, .0722][i];
  }, 0);
  assert.equal(new Set(illustrations.map(a => a.top + a.bottom)).size, 27);
  for (const art of illustrations) {
    for (const bg of [art.top, art.bottom]) for (const fg of [art.ink, art.accent]) {
      const [a,b] = [bg, fg].map(luminance).sort((x,y) => x-y);
      assert.ok((b+.05)/(a+.05) >= 4.5, art.name + ' ' + fg + ' on ' + bg);
    }
    for (const layer of Object.values(scenery(art))) {
      assert.match(decodeURIComponent(layer), /<svg [^>]*><(g|path|circle) /);
    }
  }
});

test('moved, monthly and interval repeats match the planner and respect bounds', () => {
  const base = { type:'weekly', text:'Private task', tags:['x'], repeatStartDate:range.from };
  const data = report([
    {...base, id:'a', repeatMode:'monthly', repeatDayOfMonth:15, completedDates:['2026-12-15']},
    {...base, id:'b', repeatRule:{freq:'daily',interval:2}, repeatEndDate:'2026-12-18',
      suppressedDates:['2026-12-16'], movedDates:[{from:'2026-12-16',to:'2026-12-17'}], completedDates:['2026-12-17']},
    {...base, id:'c', dayOfWeek:1, repeatStartDate:'2026-12-21'},
    {...base, id:'d', dayOfWeek:2, deletedAt:new Date('2026-12-15')},
  ]);
  assert.deepEqual(data.daily.map(d=>d.planned), [1,1,0,1,1,0,0]);
  assert.equal(data.summary.completed, 2);
  assert.equal(data.areas[0].planned, 4);
  assert.ok(!JSON.stringify(weeklyFacts(data)).includes('Private'));
  assert.equal(weeklyFacts(data).precedingWeek, null);
});

test('focus-only, quiet weeks and small samples do not create spurious comparisons', () => {
  const data = report([{ type:'focus-area', frogodoroSessions:[{date:range.to,focusTime:360},{date:'2026-12-21',focusTime:50}] }]);
  assert.equal(data.summary.activeDays, 1);
  assert.equal(data.summary.focusSeconds, 360);
  assert.equal(report([]).summary.activeDays, 0);
  const small = report([{ type:'regular', date:range.from, completed:true }]);
  assert.ok(!findings(small).some(f => f.evidence.includes('%')));
});

test('load comparison requires multiple observed days on both sides', () => {
  const data = report(Array.from({length:4}, (_,i)=>({
    type:'weekly', id:String(i), repeatRule:{freq:'daily',interval:i===0?1:3},repeatStartDate:range.patternFrom,
    completedDates:i===0?Array.from({length:56},(_,j)=>new Date(Date.parse(range.to)-86400000*j).toISOString().slice(0,10)):[],
  })));
  assert.match(findings(data)[0].title, /Shorter lists/);
  assert.equal(data.summary.bestRun, 7);
  assert.equal(data.previous.activeDays, 7);
});

test('a weekly character reflects recorded activity and never quotes personal labels', () => {
  const task = { type:'regular', text:'Private title', date:range.from, completed:true };
  assert.equal(weekCharacter(report([task])).name, 'The closer');
  const two = report([task, {...task, date:range.to}]);
  assert.equal(weekCharacter(two).name, 'List chef');
  assert.equal(weekCharacter(two).punchline, '2 days. Zero leftovers.');
  const timer = { type:'focus-area', frogodoroSessions:[{date:range.to, focusTime:5400}] };
  assert.equal(weekCharacter(report([timer])).name, 'Time keeper');
  const recurring = report([{type:'weekly', id:'routine', text:'Private title', repeatStartDate:range.from,
    repeatRule:{freq:'daily',interval:1}, completedDates:[range.from,shiftYMD(range.from,1),range.to]}]);
  const badge = weekCharacter(recurring);
  assert.deepEqual(badge, weekCharacter(recurring));
  assert.ok(!JSON.stringify(badge).includes('Private'));
});

test('heavy repeat load is counted once and shown only with enough plans', () => {
  const repeat = { type: 'weekly', repeatRule: { freq: 'daily', interval: 1 }, repeatStartDate: range.from };
  const data = report([{ ...repeat, id: 'one' }, { ...repeat, id: 'two' }, { type: 'regular', date: range.from }]);
  assert.deepEqual(findings(data)[0].visual, {kind: 'repeats', count: 14, total: 15});
  assert.ok(!findings(report([repeat])).some(f => f.visual.kind === 'repeats'));
});

const today = '2026-12-21';
const from = '2026-12-22';
const daily = Array.from({length: 7}, (_, dayOfWeek) => ({
  id: 'private-' + dayOfWeek, type: 'weekly', text: 'Private walk', notes: 'Private note',
  repeatStartDate: range.from, dayOfWeek, repeatMode: 'daily', repeatGroupId: 'private-habit',
  completedDates: dayOfWeek === 1 ? [range.from, today] : [], sectionId: 'exercise', reminder: '5m',
}));
const weekends = { mode: 'weekend', endDate: null, rule: null };

test('suggest editable, rarely completed habits with enough opportunities, keeping names out of coaching', () => {
  const data = buildReport(daily, [], range, 'UTC', today);
  const [habit] = data.habits;
  assert.equal(habit.status.schedule.mode, 'daily');
  assert.equal(habit.completed, 1);
  assert.equal(habit.planned, 7);
  const zero = {...habit, completed: 0};
  const third = {...habit, planned: 3};
  assert.deepEqual(lightRepeats([third, {...habit, planned: 2}, {...habit, completed: 3},
    {...zero, status: {reason: 'shared'}}, habit, zero]), [zero, habit, third]);
  assert.ok(findings(data).some(f => f.step.kind === 'frequency'));
  const heavy = buildReport([...daily,...daily.map(t => ({...t,id:'extra-'+t.id,repeatGroupId:'extra'}))],[],range,'UTC',today);
  assert.equal(findings(heavy)[0].step.kind, 'frequency');
  assert.doesNotMatch(JSON.stringify(weeklyFacts(data)), /private/i);
  assert.equal(findings(report([]))[0].step.kind, 'plan');
  assert.equal(findings(report([{type:'focus-area', frogodoroSessions:[{date:range.to, focusTime:60}]}]))[0].step.kind, 'timer');
});

test('forward-only frequency changes keep today, history, settings and skips, without duplicate dates', () => {
  const rows = daily.map(t => t.dayOfWeek === 6 ? {...t, suppressedDates:['2026-12-26']} : t);
  const {schedule} = currentSchedule(activeSeries(rows, from), from);
  const past = rows.map(t => ({...t, repeatEndDate:today, habitKey:habitGroupKey(t), repeatGroupId:undefined}));
  let id = 0;
  const future = futureRows(rows, weekends, from, () => 'next' + id++);
  const all = [...past,...future];
  assert.deepEqual(report(all), report(rows));
  assert.equal(all.filter(t => occursOnDate(t, today, 'UTC')).length, 1);
  assert.ok(future.every(t => t.notes === 'Private note' && t.reminder === '5m' && t.sectionId === 'exercise' && !t.completedDates));
  assert.deepEqual(activeSeries(all,from),future);
  assert.equal(currentSchedule(future,from).schedule.mode,'weekend');
  const next = previewDates(weekends, from, schedule.skipped);
  assert.deepEqual(next,['2026-12-27','2027-01-02','2027-01-03']);
  for (let i=0; i<13; i++) {
    const date = shiftYMD(from,i);
    assert.equal(all.filter(t => occursOnDate(t,date,'UTC')).length, Number(next.includes(date)));
  }
  assert.deepEqual(futureRows(rows,{mode:'none'},from,()=>''),[]);
  assert.deepEqual(previewDates({...weekends,endDate:'2026-12-23'},from),[]);
});

test('stale, shared, moved, already completed or externally managed schedules are protected', () => {
  const {schedule} = currentSchedule(daily,from);
  assert.notEqual(currentSchedule(daily.map(t => ({...t,updatedAt:new Date(1234)})),from).schedule.revision,schedule.revision);
  for (const fields of [{bondId:'buddy'}, {calendarEventId:'cal'}, {completedDates:[from]},
    {movedDates:[{from:today,to:from}]}, {repeatStartDate:'2027-01-01'}, {checklistDoneByDate:{[from]:['one']}}]) {
    assert.ok(currentSchedule([{...daily[0], ...fields}],from).reason);
  }
  assert.deepEqual(activeSeries([{...daily[0],repeatEndDate:today},{...daily[1],deletedAt:new Date()}],from),[]);
});
