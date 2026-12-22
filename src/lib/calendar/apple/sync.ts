import type { DAVCalendar } from 'tsdav';
import CalendarConnectionModel, {
  type CalendarConnectionDoc,
} from '@/lib/models/CalendarConnection';
import CalendarEventLinkModel, {
  type CalendarEventLinkDoc,
} from '@/lib/models/CalendarEventLink';
import { addDaysYMD } from '@/lib/taskOccurrence';
import { getZonedToday } from '@/lib/utils';
import {
  getUserTz,
  processRemoteChanges,
  runOutboundSweep,
  SYNC_WINDOW_FUTURE_DAYS,
  SYNC_WINDOW_PAST_DAYS,
  expansionRefreshDue,
  type RemoteChange,
} from '../engine';
import { INITIAL_SYNC_TIMEOUT_MS, runGuardedSync } from '../health';
import { zonedToUtc } from '../time';
import { appleAdapter } from './adapter';
import {
  ensureAppCalendar,
  getClient,
  listSourceCalendars,
  type AppleCalendarInfo,
  type DavClient,
} from './client';
import { parseVEVENT } from './ics';

/** Inbound changes for a single iCloud calendar within the sync window. */
async function collectCalendarChanges(
  client: DavClient,
  cal: AppleCalendarInfo,
  links: CalendarEventLinkDoc[],
  windowStart: string,
  windowEnd: string,
  tz: string,
  refreshExpanded: boolean,
): Promise<RemoteChange[]> {
  const calendar = { url: cal.url } as DAVCalendar;
  const objects = await client.fetchCalendarObjects({
    calendar,
    timeRange: {
      start: zonedToUtc(windowStart, '00:00', tz).toISOString(),
      end: zonedToUtc(addDaysYMD(windowEnd, 1), '00:00', tz).toISOString(),
    },
  });

  const calendarLinks = links.filter((l) => l.providerHref?.startsWith(cal.url));
  const expandedHrefs = new Set(
    calendarLinks.filter((l) => l.recurrenceInstanceId).map((l) => l.providerHref),
  );
  const etagByHref = new Map(
    calendarLinks.filter((l) => l.providerHref).map((l) => [l.providerHref!, l.etag]),
  );

  const changes: RemoteChange[] = [];
  const seenHrefs = new Set<string>();

  for (const obj of objects) {
    if (!obj.url || !obj.data) continue;
    seenHrefs.add(obj.url);
    const refresh = refreshExpanded && expandedHrefs.has(obj.url);
    if (!refresh && obj.etag && etagByHref.has(obj.url) && etagByHref.get(obj.url) === obj.etag) {
      continue;
    }
    const parsed = parseVEVENT(String(obj.data), tz);
    changes.push({
      providerHref: obj.url,
      providerUid: 'uid' in parsed ? parsed.uid : undefined,
      etag: obj.etag ?? undefined,
      status: 'active',
      parse: parsed,
    });
  }

  // Linked events not returned by the window query: either deleted remotely
  // or simply out of window — a multiget on their hrefs tells them apart.
  const missingHrefs = Array.from(
    new Set(
      calendarLinks
        .map((l) => l.providerHref)
        .filter((h): h is string => !!h && !seenHrefs.has(h)),
    ),
  );
  if (missingHrefs.length > 0) {
    const found = await client.fetchCalendarObjects({
      calendar,
      objectUrls: missingHrefs,
    });
    const foundSet = new Set(
      found.filter((o) => o.url && o.data).map((o) => o.url),
    );
    for (const href of missingHrefs) {
      if (!foundSet.has(href)) {
        changes.push({ providerHref: href, status: 'cancelled' });
      }
    }
  }

  return changes;
}

/**
 * One inbound sync pass for an iCloud connection, across every calendar
 * except the app-owned "Frogress" one. Cheap when nothing changed: each
 * calendar's ctag (from a single calendar-home PROPFIND) gates whether it's
 * re-fetched at all.
 */
export async function appleInbound(
  conn: CalendarConnectionDoc,
  opts?: { force?: boolean },
): Promise<boolean> {
  if (!conn.settings.importEnabled) return false;
  const tz = await getUserTz(conn.userId);

  const client = await getClient(conn);
  const calendars = await listSourceCalendars(client, conn.appCalendarUrl);

  const today = getZonedToday(tz);
  const windowStart = addDaysYMD(today, -SYNC_WINDOW_PAST_DAYS);
  const windowEnd = addDaysYMD(today, SYNC_WINDOW_FUTURE_DAYS);

  const links = await CalendarEventLinkModel.find({
    userId: conn.userId,
    connectionId: conn._id,
  }).lean<CalendarEventLinkDoc[]>();

  const priorCtags = conn.calendarCtags ?? {};
  const nextCtags: Record<string, string> = { ...priorCtags };
  const changes: RemoteChange[] = [];
  let queriedAny = false;

  const refreshExpanded = expansionRefreshDue(conn);
  for (const cal of calendars) {
    const changed =
      !!opts?.force ||
      !cal.ctag ||
      priorCtags[cal.url] !== cal.ctag ||
      (refreshExpanded &&
        links.some((l) => l.recurrenceInstanceId && l.providerHref?.startsWith(cal.url)));
    if (!changed) continue;
    queriedAny = true;
    changes.push(
      ...(await collectCalendarChanges(
        client,
        cal,
        links,
        windowStart,
        windowEnd,
        tz,
        refreshExpanded,
      )),
    );
    if (cal.ctag) nextCtags[cal.url] = cal.ctag;
    else delete nextCtags[cal.url];
  }

  if (!queriedAny) {
    await CalendarConnectionModel.updateOne(
      { _id: conn._id },
      { $set: { lastIncrementalSyncAt: new Date() } },
    );
    return false;
  }

  const appChanged = await processRemoteChanges(conn, appleAdapter, changes, tz);

  await CalendarConnectionModel.updateOne(
    { _id: conn._id },
    {
      $set: {
        calendarCtags: nextCtags,
        lastIncrementalSyncAt: new Date(),
        ...(refreshExpanded ? { lastExpansionAt: new Date() } : {}),
      },
    },
  );

  return appChanged;
}

/** Full connect-time sync: create the app calendar, pull events, push app tasks. */
export async function appleInitialSync(conn: CalendarConnectionDoc): Promise<boolean> {
  return runGuardedSync(
    conn,
    'initial sync',
    async () => {
      if (conn.settings.exportEnabled) await ensureAppCalendar(conn);
      const appChanged = await appleInbound(conn, { force: true });
      await runOutboundSweep(conn.userId, { apple: appleAdapter });
      await CalendarConnectionModel.updateOne(
        { _id: conn._id },
        { $set: { lastFullSyncAt: new Date() } },
      );
      return appChanged;
    },
    { timeoutMs: INITIAL_SYNC_TIMEOUT_MS },
  );
}
