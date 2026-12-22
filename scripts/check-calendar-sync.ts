import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import mongoose from 'mongoose';
import { googleToNeutral } from '../src/lib/calendar/google/map';
import { localizeRecurrence } from '../src/lib/calendar/recurrence';
import type { NeutralRecurrence } from '../src/lib/calendar/types';
import { addDaysYMD, dowFromYMD, occursOnDate } from '../src/lib/taskOccurrence';

const TZ = 'Asia/Jerusalem';
const NY = 'America/New_York';
const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

let failures = 0;
function check(name: string, cond: boolean, detail?: unknown) {
  if (cond) console.log(`ok   ${name}`);
  else {
    failures++;
    console.error(`FAIL ${name}`, detail ?? '');
  }
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function checkLocalize() {
  const monthly = (byMonthday: number[]): NeutralRecurrence => ({
    freq: 'monthly',
    interval: 1,
    byMonthday,
  });
  const weekly = (byWeekday: number[], interval = 1): NeutralRecurrence => ({
    freq: 'weekly',
    interval,
    byWeekday,
  });
  const next = (rec: NeutralRecurrence) => localizeRecurrence(rec, '2027-01-12', '2027-01-13');
  const prev = (rec: NeutralRecurrence) => localizeRecurrence(rec, '2027-01-12', '2027-01-11');

  const tuesday = weekly([2]);
  check('same day: rule untouched', localizeRecurrence(tuesday, '2027-01-12', '2027-01-12') === tuesday);
  check('next day: Tuesday -> Wednesday', same(next(tuesday)?.byWeekday, [3]));
  check('next day: Saturday wraps to Sunday', same(next(weekly([5, 6]))?.byWeekday, [0, 6]));
  check('next day: biweekly Fri+Sat not representable', next(weekly([5, 6], 2)) === null);
  check('previous day: Sunday wraps to Saturday', same(prev(weekly([0]))?.byWeekday, [6]));
  check('next day: 12th -> 13th', same(next(monthly([12]))?.byMonthday, [13]));
  check('next day: last day -> 1st', same(next(monthly([-1]))?.byMonthday, [1]));
  check('next day: 28th not representable', next(monthly([28])) === null);
  check('previous day: 1st -> last day', same(prev(monthly([1]))?.byMonthday, [-1]));
  check('previous day: 29th not representable', prev(monthly([29])) === null);
  check(
    'next day: 2nd Tuesday not representable',
    next({ freq: 'monthly', interval: 1, nthWeekday: { nth: 2, weekday: 2 } }) === null,
  );

  const skipped = googleToNeutral(
    {
      id: 'x',
      summary: 'Call',
      start: { dateTime: '2027-01-12T20:00:00-05:00', timeZone: NY },
      end: { dateTime: '2027-01-12T21:00:00-05:00', timeZone: NY },
      recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=TU', `EXDATE;TZID=${NY}:20270119T200000`],
    },
    TZ,
  );
  check(
    'skipped day follows the local date',
    skipped.kind === 'event' && same(skipped.neutral.exdates, ['2027-01-20']),
    skipped,
  );
}

const googleCalendars: Record<string, any[]> = { primary: [], appcal: [] };
let writes: string[] = [];

function googleInstances(event: any, timeMin: string, timeMax: string) {
  const rule = event.recurrence[0] as string;
  const nth = rule.match(/BYDAY=(\d)(\w\w)/)!;
  const first = event.start.date ?? event.start.dateTime.slice(0, 10);
  const items: any[] = [];
  for (let d = first; d < addDaysYMD(first, 400); d = addDaysYMD(d, 1)) {
    if (DAYS[dowFromYMD(d)] !== nth[2] || Math.ceil(Number(d.slice(8)) / 7) !== Number(nth[1]))
      continue;
    const start = event.start.date
      ? { date: d }
      : { dateTime: d + event.start.dateTime.slice(10), timeZone: event.start.timeZone };
    const at = Date.parse(start.date ?? start.dateTime!);
    if (at >= Date.parse(timeMin) && at < Date.parse(timeMax))
      items.push({ id: `${event.id}_${d}`, recurringEventId: event.id, start });
  }
  return items;
}

const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: any, init: any = {}) => {
  const url = new URL(String(input));
  if (!url.hostname.endsWith('googleapis.com')) return realFetch(input, init);
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  if (url.pathname.endsWith('/token')) return reply({ access_token: 'a', expires_in: 3600 });
  const [, cal, eventId, instances] = url.pathname.match(
    /calendars\/([^/]+)(?:\/events(?:\/([^/]+))?(\/instances)?)?$/,
  )!;
  const events = googleCalendars[cal];
  const method = init.method ?? 'GET';
  if (method !== 'GET') writes.push(`${method} ${cal}`);
  const event = events.find((e) => e.id === eventId);
  if (eventId && !event) return reply({}, 404);
  if (instances)
    return reply({
      items: googleInstances(event, url.searchParams.get('timeMin')!, url.searchParams.get('timeMax')!),
    });
  if (!eventId && method === 'POST') {
    const created = { id: `new${events.length}`, etag: '1', ...JSON.parse(init.body) };
    events.push(created);
    return reply(created);
  }
  if (!eventId) return reply({ items: events });
  if (method === 'PATCH') Object.assign(event, JSON.parse(init.body));
  if (method === 'DELETE') events.splice(events.indexOf(event), 1);
  return reply(event);
}) as typeof fetch;

const APPLE_HOME = 'https://caldav.test/home/';
const APPLE_APP = `${APPLE_HOME}frogress/`;
const appleObjects = new Map<string, { url: string; data: string; etag: string }>();
let appleVersion = 1;

function fakeDavClient() {
  const write = (kind: string) => (arg: any) => {
    const url = arg.calendarObject?.url ?? `${arg.calendar.url}${arg.filename}`;
    writes.push(`${kind} ${url.startsWith(APPLE_APP) ? 'appcal' : 'primary'}`);
    if (kind === 'DELETE') appleObjects.delete(url);
    else
      appleObjects.set(url, {
        url,
        data: arg.iCalString ?? arg.calendarObject.data,
        etag: String(++appleVersion),
      });
    return Promise.resolve(new Response('', { headers: { etag: String(appleVersion) } }));
  };
  return {
    fetchCalendars: async () => [
      { url: `${APPLE_HOME}work/`, displayName: 'Work', ctag: String(appleVersion) },
      { url: APPLE_APP, displayName: 'Frogress', ctag: '1' },
    ],
    fetchCalendarObjects: async ({ calendar, objectUrls }: any) =>
      Array.from(appleObjects.values()).filter((o) =>
        objectUrls ? objectUrls.includes(o.url) : o.url.startsWith(calendar.url),
      ),
    createCalendarObject: write('POST'),
    updateCalendarObject: write('PATCH'),
    deleteCalendarObject: write('DELETE'),
  };
}

const MONGOD = process.env.MONGOD_BINARY ?? '';

async function startMongo() {
  const dir = mkdtempSync(join(tmpdir(), 'frogress-calendar-'));
  const db = spawn(
    MONGOD,
    ['--dbpath', dir, '--port', '0', '--bind_ip', '127.0.0.1', '--wiredTigerCacheSizeGB', '0.25'],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const port = await new Promise<string>((resolve, reject) => {
    let log = '';
    const timer = setTimeout(() => reject(new Error(log.slice(-500))), 15000);
    db.on('error', reject);
    db.stdout.on('data', (chunk) => {
      log = (log + chunk).slice(-5000);
      const match = log.match(/Waiting for connections.*?"port":(\d+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
  });
  process.env.MONGODB_URI = `mongodb://127.0.0.1:${port}`;
  return async () => {
    await mongoose.disconnect();
    const exited = new Promise((resolve) => db.once('exit', resolve));
    db.kill();
    await exited;
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  };
}

async function checkSync() {
  process.env.CALENDAR_CRED_KEY = Buffer.alloc(32).toString('base64');
  process.env.GOOGLE_CALENDAR_CLIENT_ID = 'id';
  process.env.GOOGLE_CALENDAR_CLIENT_SECRET = 'secret';
  const { default: connectMongo } = await import('../src/lib/mongoose');
  const { default: TaskModel } = await import('../src/lib/models/Task');
  const { default: UserModel } = await import('../src/lib/models/User');
  const { default: ConnectionModel } = await import('../src/lib/models/CalendarConnection');
  const { default: LinkModel } = await import('../src/lib/models/CalendarEventLink');
  const { encryptSecret } = await import('../src/lib/calendar/crypto');
  const { googleInbound } = await import('../src/lib/calendar/google/sync');
  const { googleAdapter } = await import('../src/lib/calendar/google/adapter');
  const { appleInbound } = await import('../src/lib/calendar/apple/sync');
  const { appleAdapter } = await import('../src/lib/calendar/apple/adapter');
  const { runOutboundSweep } = await import('../src/lib/calendar/engine');
  const { getZonedToday } = await import('../src/lib/utils');
  const { createTasksForUser } = await import('../src/app/api/tasks/route');
  await connectMongo();
  const today = getZonedToday(TZ);

  const onDay = (dow: number, from: string) => {
    let d = from;
    while (dowFromYMD(d) !== dow) d = addDaysYMD(d, 1);
    return d;
  };
  const nthOf = (nth: number, dow: number, from: string) => {
    let d = onDay(dow, from);
    while (Math.ceil(Number(d.slice(8)) / 7) !== nth) d = addDaysYMD(d, 7);
    return d;
  };
  const range = (days: number, keep: (d: string) => boolean) =>
    Array.from({ length: days }, (_, i) => addDaysYMD(today, i)).filter(keep);

  async function account(provider: 'google' | 'apple') {
    const _id = new mongoose.Types.ObjectId();
    const uid = String(_id);
    for (const id of [_id, uid])
      await UserModel.collection.insertOne({
        _id: id as any,
        notificationPrefs: { timezone: TZ },
      });
    const conn = await ConnectionModel.create({
      userId: uid,
      provider,
      status: 'active',
      calendarId: 'primary',
      appCalendarId: 'appcal',
      appCalendarUrl: APPLE_APP,
      encRefreshToken: encryptSecret('x'),
      settings: { importEnabled: true, exportEnabled: true },
    });
    const cache = ((globalThis as any).caldavClientCache ??= new Map());
    cache.set(String(conn._id), { client: fakeDavClient(), expires: Infinity });
    googleCalendars.primary = [];
    googleCalendars.appcal = [];
    appleObjects.clear();
    writes = [];
    const load = async () => (await ConnectionModel.findById(conn._id).lean()) as any;
    return {
      uid,
      conn,
      pull: async () =>
        provider === 'google' ? googleInbound(await load()) : appleInbound(await load()),
      push: () =>
        runOutboundSweep(uid, { google: googleAdapter, apple: appleAdapter }),
      tasks: () => TaskModel.find({ userId: uid }).lean<any[]>(),
      links: () => LinkModel.find({ userId: uid }).lean<any[]>(),
      days: async (span = 40) => {
        const docs = await TaskModel.find({ userId: uid }).lean<any[]>();
        return range(span, () => true).flatMap((d) =>
          docs.filter((t) => occursOnDate(t, d, TZ)).map(() => d),
        );
      },
    };
  }

  const timed = (day: string, hm = '10:00', end = '11:00') => ({
    start: { dateTime: `${day}T${hm}:00+02:00`, timeZone: TZ },
    end: { dateTime: `${day}T${end}:00+02:00`, timeZone: TZ },
  });
  const evening = (day: string) => ({
    start: { dateTime: `${day}T20:00:00-05:00`, timeZone: NY },
    end: { dateTime: `${day}T21:00:00-05:00`, timeZone: NY },
  });
  const longAgo = addDaysYMD(today, -140);
  const tuesdays = range(40, (d) => dowFromYMD(d) === 2);

  for (const [name, rule, start] of [
    ['weekly', 'FREQ=WEEKLY;BYDAY=TU', onDay(2, longAgo)],
    ['monthly 2nd Tuesday', 'FREQ=MONTHLY;BYDAY=2TU', nthOf(2, 2, longAgo)],
    ['daily', 'FREQ=DAILY', longAgo],
  ]) {
    const a = await account('google');
    const event: any = { id: 'e', summary: 'Standup', ...timed(start), recurrence: [`RRULE:${rule}`] };
    googleCalendars.primary = [event];
    await a.pull();
    const before = await a.days();
    await a.push();
    await a.pull();
    await a.push();
    check(`google ${name}: nothing written, no copy`, writes.length === 0, writes);
    check(`google ${name}: no duplicate task`, before.length > 0 && same(await a.days(), before));
    event.summary = 'Renamed';
    await a.pull();
    await a.push();
    const docs = await a.tasks();
    check(
      `google ${name}: rename reaches the task`,
      docs.every((t) => t.text === 'Renamed') && same(await a.days(), before) && !writes.length,
      docs.map((t) => t.text),
    );
  }

  {
    const a = await account('google');
    const event: any = {
      id: 'e',
      summary: 'Gym',
      ...timed(onDay(2, longAgo)),
      recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=TU'],
    };
    googleCalendars.primary = [event];
    await a.pull();
    event.recurrence = ['RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'];
    await a.pull();
    await a.push();
    const weekdays = range(40, (d) => dowFromYMD(d) > 0 && dowFromYMD(d) < 6);
    check('google: changed repeat is applied', same(await a.days(), weekdays), await a.days());
    event.recurrence = ['RRULE:FREQ=WEEKLY;BYDAY=TU'];
    await a.pull();
    await a.push();
    check('google: repeat changed back', same(await a.days(), tuesdays), await a.days());
    const until = tuesdays[1];
    event.recurrence = [`RRULE:FREQ=WEEKLY;BYDAY=TU;UNTIL=${until.replace(/-/g, '')}T215959Z`];
    await a.pull();
    check('google: new end date is applied', same(await a.days(), tuesdays.slice(0, 2)), await a.days());
    check('google: repeat changes write nothing', writes.length === 0, writes);
  }

  {
    const a = await account('google');
    const event: any = {
      id: 'e',
      summary: 'Yoga',
      ...timed(onDay(2, longAgo)),
      recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=TU'],
    };
    googleCalendars.primary = [event];
    await a.pull();
    await TaskModel.updateMany({ userId: a.uid }, { $set: { text: 'My yoga' } });
    await a.push();
    check('google: editing an imported task writes nothing', writes.length === 0, writes);
    await TaskModel.updateMany({ userId: a.uid }, { $set: { repeatEndDate: addDaysYMD(today, -1) } });
    for (const summary of ['Yoga 3', 'Yoga 4']) {
      event.summary = summary;
      await a.pull();
    }
    check('google: a series ended in the app stays ended', (await a.days()).length === 0);
    await TaskModel.deleteMany({ userId: a.uid });
    await a.push();
    await a.pull();
    event.summary = 'Yoga 2';
    await a.pull();
    check('google: a task deleted in the app stays deleted', (await a.tasks()).length === 0);
    check('google: the real event is still there', googleCalendars.primary.length === 1 && !writes.length);
  }

  {
    const a = await account('google');
    const event: any = {
      id: 'e',
      summary: 'Class',
      ...timed(onDay(2, longAgo)),
      recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=TU'],
    };
    googleCalendars.primary = [event];
    await a.pull();
    const done = addDaysYMD(today, -7);
    await TaskModel.updateMany({ userId: a.uid }, { $set: { completedDates: [done] } });
    event.status = 'cancelled';
    await a.pull();
    await a.push();
    const docs = await a.tasks();
    check(
      'google: cancelled series ends but keeps its history',
      docs.length === 1 && docs[0].completedDates[0] === done && (await a.days()).length === 0,
      docs,
    );
    check('google: cancelled series is not exported', writes.length === 0, writes);
    delete event.status;
    await a.pull();
    check('google: a restored series comes back once', same(await a.days(), tuesdays), await a.days());
  }

  {
    const a = await account('google');
    googleCalendars.primary = [
      { id: 'w', summary: 'NY weekly', ...evening(onDay(2, longAgo)), recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=TU'] },
    ];
    await a.pull();
    const wednesdays = range(40, (d) => dowFromYMD(d) === 3);
    check('time zones: weekly lands on the local day', same(await a.days(), wednesdays), await a.days());
  }

  {
    const a = await account('google');
    const event: any = {
      id: 'm',
      summary: 'NY board',
      ...evening(nthOf(2, 2, longAgo)),
      recurrence: ['RRULE:FREQ=MONTHLY;BYDAY=2TU'],
    };
    googleCalendars.primary = [event];
    await a.pull();
    const afterSecondTuesday = range(60, (d) => {
      const eve = addDaysYMD(d, -1);
      return dowFromYMD(eve) === 2 && Math.ceil(Number(eve.slice(8)) / 7) === 2;
    });
    check('time zones: 2nd Tuesday lands on the local day', same(await a.days(60), afterSecondTuesday), await a.days(60));
    await a.pull();
    await a.push();
    check('time zones: re-sent event adds nothing', same(await a.days(60), afterSecondTuesday) && !writes.length);

    const last = afterSecondTuesday[afterSecondTuesday.length - 1];
    const dropped = await TaskModel.findOne({ userId: a.uid, date: last }).lean<any>();
    await TaskModel.deleteOne({ _id: dropped._id });
    await LinkModel.deleteOne({ taskId: dropped.id });
    googleCalendars.primary = [];
    await ConnectionModel.updateOne({ _id: a.conn._id }, { $set: { syncToken: 's' }, $unset: { lastExpansionAt: 1 } });
    const listed = globalThis.fetch;
    globalThis.fetch = (async (input: any, init: any) => {
      if (String(input).includes('syncToken=')) return new Response(JSON.stringify({ items: [] }));
      googleCalendars.primary = [event];
      return listed(input, init);
    }) as typeof fetch;
    await a.pull();
    globalThis.fetch = listed;
    check('expanded events roll forward daily', same(await a.days(60), afterSecondTuesday), await a.days(60));
  }

  {
    const a = await account('google');
    googleCalendars.primary = [];
    await createTasksForUser(
      a.uid,
      {
        text: 'Mine',
        dates: [nthOf(2, 2, today)],
        repeatRule: { freq: 'monthly', interval: 1, nthWeekday: { nth: 2, weekday: 2 } },
      },
      TZ,
    );
    await a.push();
    await a.push();
    check(
      'app tasks still export once to the Frogress calendar',
      same(writes, ['POST appcal']) &&
        googleCalendars.appcal[0].recurrence[0] === 'RRULE:FREQ=MONTHLY;BYDAY=2TU',
      writes,
    );
    await TaskModel.updateMany({ userId: a.uid }, { $set: { text: 'Mine 2' } });
    await a.push();
    check('app edits still reach the Frogress calendar', googleCalendars.appcal[0].summary === 'Mine 2');
    await TaskModel.deleteMany({ userId: a.uid });
    await a.push();
    check('app deletes still reach the Frogress calendar', googleCalendars.appcal.length === 0);
  }

  {
    const a = await account('apple');
    const url = `${APPLE_HOME}work/x.ics`;
    const start = onDay(2, longAgo).replace(/-/g, '');
    const ics = (summary: string) =>
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Test//EN',
        'BEGIN:VEVENT',
        'UID:x',
        'DTSTAMP:20260701T000000Z',
        `SUMMARY:${summary}`,
        'LOCATION:Room 4',
        `DTSTART:${start}T100000`,
        `DTEND:${start}T110000`,
        'RRULE:FREQ=WEEKLY;BYDAY=TU',
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n');
    appleObjects.set(url, { url, data: ics('Review'), etag: String(++appleVersion) });
    await a.pull();
    await a.push();
    check('apple: imported event is left untouched', writes.length === 0, writes);
    check('apple: weekly days', same(await a.days(), tuesdays), await a.days());
    appleObjects.set(url, { url, data: ics('Review 2'), etag: String(++appleVersion) });
    await a.pull();
    await a.push();
    const docs = await a.tasks();
    check('apple: rename reaches the task', docs.length === 1 && docs[0].text === 'Review 2', docs);
    await TaskModel.deleteMany({ userId: a.uid });
    await a.push();
    check('apple: deleting the task keeps the real event', appleObjects.has(url) && !writes.length, writes);
  }
}

async function main() {
  checkLocalize();
  if (!existsSync(MONGOD)) {
    console.log('skip sync checks: set MONGOD_BINARY to run them');
  } else {
    const stop = await startMongo();
    try {
      await checkSync();
    } finally {
      await stop();
    }
  }
  if (failures > 0) {
    console.error(`\n${failures} check(s) failed`);
    process.exit(1);
  }
  console.log('\nAll calendar sync checks passed');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
