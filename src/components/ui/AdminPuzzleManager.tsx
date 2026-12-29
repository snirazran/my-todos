'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { AdminCard, Field, inputClass, LoadingBlock, Notice, PondButton, SaveBar, ToggleRow, TONES, type Tone } from '@/components/admin/kit';
import { prizeKey } from '@/components/admin/puzzle/puzzle';
import {
  dayCount,
  dayLabel,
  eventLength,
  findClash,
  findProblem,
  freshEvent,
  localToday,
  makeRoom,
  prizeView,
  PUZZLE_API,
  request,
  sendEvent,
  type PuzzlePayload,
} from '@/components/admin/puzzle/puzzle';
import { PuzzlePreview } from '@/components/admin/puzzle/PuzzlePreview';
import { PuzzlePrizes, type PrizeShelves } from '@/components/admin/puzzle/PuzzlePrizes';
import { PuzzleTiming } from '@/components/admin/puzzle/PuzzleTiming';
import { usePuzzlePicture } from '@/components/admin/puzzle/usePuzzlePicture';
import type { GiftItem } from '@/components/admin/grants/grants';
import {
  eventDaysLeft,
  eventStatus,
  GALA_EVENT,
  pictureUrl,
  PUZZLE_LIMITS,
  type PuzzleEvent,
  type PuzzlePrizeView,
} from '@/lib/quests/puzzleEvent';
import { cn } from '@/lib/utils';
import { daysBetweenYMD } from '@/lib/weekStart';

type Status = ReturnType<typeof eventStatus>;

const STATUS: Record<Status, { label: string; tone: Tone }> = {
  live: { label: 'Live now', tone: 'pond' },
  scheduled: { label: 'Scheduled', tone: 'sky' },
  off: { label: 'Off', tone: 'stone' },
  ended: { label: 'Ended', tone: 'stone' },
};
const ORDER: Status[] = ['live', 'scheduled', 'off', 'ended'];
const NEW = '';

function StatusChip({ status }: { status: Status }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-black', TONES[STATUS[status].tone].chip)}>
      {status === 'live' && <span className="size-2 rounded-full bg-primary" />}
      {STATUS[status].label}
    </span>
  );
}

function dates(event: PuzzleEvent, today: string) {
  const status = eventStatus(event, today);
  if (status === 'live') return event.endsOn ? `${dayCount(eventDaysLeft(event, today))} left` : 'No end date';
  if (status === 'scheduled') return `Starts in ${dayCount(daysBetweenYMD(today, event.startsOn))}`;
  if (status === 'ended') return `Ended ${dayLabel(event.endsOn!, today)}`;
  return `From ${dayLabel(event.startsOn, today)}${event.endsOn ? `, ${dayCount(eventLength(event))}` : ''}`;
}

export function AdminPuzzleManager() {
  const [data, setData] = useState<PuzzlePayload | null>(null);
  const [drafts, setDrafts] = useState<Record<string, PuzzleEvent>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [shelves, setShelves] = useState<PrizeShelves>({ item: null, furniture: null });
  const [busy, setBusy] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [result, setResult] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [today] = useState(localToday);
  const editor = useRef<HTMLDivElement>(null);

  const fail = (error: unknown) =>
    setResult({ type: 'error', text: error instanceof Error ? error.message : 'That did not work. Try again' });

  useEffect(() => {
    request<PuzzlePayload>(PUZZLE_API).then(setData, fail);
    request<{ entries: GiftItem[] }>('/api/admin/campaigns/reward-catalog')
      .then(({ entries }) => setShelves((all) => ({ ...all, item: entries.filter((entry) => entry.kind === 'item') })))
      .catch(() => setShelves((all) => ({ ...all, item: [] })));
    request<{ items: GiftItem[] }>('/api/admin/grants/furniture')
      .then(({ items }) => setShelves((all) => ({ ...all, furniture: items.map((item) => ({ ...item, kind: 'furniture' }) as GiftItem) })))
      .catch(() => setShelves((all) => ({ ...all, furniture: [] })));
  }, []);

  const items = useMemo(
    () => Object.fromEntries([...(shelves.item ?? []), ...(shelves.furniture ?? [])].map((item) => [prizeKey(item), item])),
    [shelves],
  );
  const events = useMemo(
    () => [...(data?.events ?? [])].sort((a, b) =>
      ORDER.indexOf(eventStatus(a, today)) - ORDER.indexOf(eventStatus(b, today)) || b.startsOn.localeCompare(a.startsOn)),
    [data, today],
  );
  const id = selected ?? events[0]?.id ?? NEW;
  const saved = events.find((event) => event.id === id);
  const event = drafts[id] ?? saved;

  const change = useCallback((patch: Partial<PuzzleEvent>) => {
    setResult(null);
    setDrafts((all) => {
      const base = all[id] ?? saved;
      return base ? { ...all, [id]: { ...base, ...patch } } : all;
    });
  }, [id, saved]);

  const prizes = useMemo(
    () => (event?.prizes ?? []).flatMap<PuzzlePrizeView>((prize) => prizeView(prize, items) ?? []),
    [event?.prizes, items],
  );
  const picture = usePuzzlePicture({
    prizes,
    ready: !!shelves.item && prizes.length > 0 && prizes.length === event?.prizes.length,
    picture: event?.picture ?? null,
    onChange: (next) => change({ picture: next }),
  });

  if (!data) return result ? <Notice type="error">{result.text}. Refresh the page to try again.</Notice> : <LoadingBlock rows={3} />;

  const forget = (key: string) => setDrafts(({ [key]: _, ...rest }) => rest);
  const isDirty = (key: string) => {
    const before = events.find((other) => other.id === key);
    return !!drafts[key] && (!before || JSON.stringify(drafts[key]) !== JSON.stringify(before));
  };
  const open = (key: string) => {
    setSelected(key);
    setResult(null);
    setRemoving(false);
    if (window.innerWidth < 1024) window.setTimeout(() => editor.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };
  const start = (from?: PuzzleEvent) => {
    if (from || !drafts[NEW]) setDrafts((all) => ({ ...all, [NEW]: freshEvent(events, today, from) }));
    open(NEW);
  };
  const run = async (name: string, action: () => Promise<string>) => {
    setBusy(name);
    setResult(null);
    try {
      setResult({ type: 'success', text: await action() });
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  };
  const save = () => {
    if (!event) return;
    const problem = findProblem(event, today) ?? (clash && 'Another puzzle runs on these dates. Make room for this one below');
    if (problem) return setResult({ type: 'error', text: problem });
    void run('save', async () => {
      const next = await sendEvent(event);
      setData(next);
      forget(id);
      setSelected(next.savedId);
      const status = eventStatus(event, today);
      return status === 'live' ? 'Saved. Players see it within a minute.'
        : status === 'scheduled' ? `Saved. It starts ${dayLabel(event.startsOn, today)}.` : 'Saved.';
    });
  };
  const remove = () => {
    if (!saved) {
      forget(NEW);
      setSelected(null);
      return;
    }
    void run('remove', async () => {
      setData(await request<PuzzlePayload>(PUZZLE_API, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      }));
      forget(id);
      setSelected(null);
      setRemoving(false);
      return `“${saved.title}” was deleted.`;
    });
  };

  const list = drafts[NEW] ? [drafts[NEW], ...events] : events;
  const clash = event && findClash(event, events, today);
  const room = clash && makeRoom(clash, event);
  const cutsShort = !!clash && !!room && !!data.players[clash.id]?.playing
    && (!room.enabled || eventDaysLeft(room, today) < clash.days);
  const counts = event && data.players[event.id];
  const status = event && eventStatus(event, today);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[260px_minmax(0,1fr)_380px]">
      <section aria-label="Puzzle events" className="grid min-w-0 gap-2.5 lg:col-span-2 xl:sticky xl:top-6 xl:col-span-1">
        <PondButton onClick={() => start()}><Plus className="size-4" strokeWidth={3} /> New puzzle event</PondButton>
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
          {list.map((entry) => {
            const shown = drafts[entry.id] ?? entry;
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  aria-pressed={entry.id === id}
                  onClick={() => open(entry.id)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-[20px] border bg-card p-2.5 text-left transition',
                    entry.id === id ? 'border-primary ring-2 ring-primary/25' : 'border-border/70 hover:bg-muted/40',
                  )}
                >
                  <span
                    className="size-14 shrink-0 rounded-2xl bg-[#12402f] bg-cover bg-center"
                    style={shown.prizes.length || shown.picture ? { backgroundImage: `url(${pictureUrl(shown.picture?.id ?? null, 'scene')})` } : undefined}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-black text-foreground">{shown.title || 'New event'}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      {entry.id ? <StatusChip status={eventStatus(entry, today)} /> : null}
                      <span className="text-[12px] font-bold text-muted-foreground">
                        {!entry.id ? 'Not saved yet' : isDirty(entry.id) ? 'Unsaved changes' : dates(entry, today)}
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {event && status && (
        <>
          <div ref={editor} className="grid min-w-0 scroll-mt-20 gap-5">
            {result && <Notice type={result.type}>{result.text}</Notice>}
            <AdminCard>
              <div className="grid gap-5">
                <Field label="Name players see">
                  <input
                    value={event.title}
                    maxLength={PUZZLE_LIMITS.title}
                    placeholder="Spring Party"
                    onChange={(input) => change({ title: input.target.value })}
                    className={cn(inputClass, '!h-12 text-[16px] font-black')}
                  />
                </Field>
                <ToggleRow
                  title={event.enabled ? 'The event is on' : 'The event is off'}
                  description={event.enabled
                    ? status === 'ended' ? 'Its last day has passed, so players no longer see it.' : 'Players see it on the dates below.'
                    : 'Nobody sees it, even players who are in the middle of it.'}
                  checked={event.enabled}
                  onChange={(enabled) => change({ enabled })}
                />
                {saved && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
                    <p className="mr-auto text-[13px] font-bold text-muted-foreground">
                      {counts ? <><b className="text-foreground">{counts.playing.toLocaleString()}</b> playing, <b className="text-foreground">{counts.finished.toLocaleString()}</b> finished</> : 'Nobody has started it yet'}
                    </p>
                    <PondButton size="sm" variant="ghost" onClick={() => start(event)}><Copy className="size-4" /> Run again</PondButton>
                    {!counts && id !== GALA_EVENT.id && (
                      <PondButton size="sm" variant={removing ? 'danger' : 'ghost'} loading={busy === 'remove'} onClick={() => (removing ? remove() : setRemoving(true))}>
                        <Trash2 className="size-4" /> {removing ? 'Yes, delete it' : 'Delete'}
                      </PondButton>
                    )}
                  </div>
                )}
              </div>
            </AdminCard>
            {clash && room && (
              <Notice type="error">
                “{clash.title}” {clash.endsOn ? `runs until ${dayLabel(clash.endsOn, today)}` : 'has no end date'}, and only one puzzle can run at a time.
                {cutsShort && ` ${data.players[clash.id].playing.toLocaleString()} playing now would be cut off.`}
                <span className="mt-2 block">
                  <PondButton
                    size="sm"
                    variant="secondary"
                    loading={busy === 'room'}
                    onClick={() => void run('room', async () => {
                      setData(await sendEvent(room));
                      forget(clash.id);
                      return room.enabled && room.endsOn! >= today
                        ? `“${clash.title}” now ends ${dayLabel(room.endsOn!, today)}.` : `“${clash.title}” has ended.`;
                    })}
                  >
                    {room.enabled && room.endsOn! >= today
                      ? `End “${clash.title}” ${room.endsOn === today ? 'today' : `on ${dayLabel(room.endsOn!, today)}`}`
                      : `End “${clash.title}” now`}
                  </PondButton>
                </span>
              </Notice>
            )}
            {saved && !saved.prizes.length && !event.prizes.length && (
              <Notice type="info">The prizes of this event are not in the cosmetics catalog, so players who finish are waiting. Pick prizes and save, and they get them.</Notice>
            )}
            <PuzzlePrizes event={event} shelves={shelves} items={items} onChange={change} />
            <PuzzleTiming event={event} today={today} onChange={change} />
          </div>
          <div className="min-w-0 lg:sticky lg:top-6">
            <PuzzlePreview
              custom={!!event.picture?.custom}
              today={today}
              picture={picture}
              view={{
                id: 'admin-preview',
                title: event.title.trim() || 'New event',
                days: Math.max(PUZZLE_LIMITS.minDays, Math.min(event.days, eventLength(event))),
                endsOn: null,
                picture: event.picture?.id ?? null,
                prizes,
              }}
            />
          </div>
          <SaveBar
            dirty={isDirty(id)}
            saving={busy === 'save' || (picture.busy && prizes.length > 0)}
            onSave={save}
            onDiscard={saved ? () => forget(id) : remove}
            label={picture.busy && prizes.length > 0 ? 'Making the picture' : saved ? 'Unsaved changes' : 'New event'}
            saveLabel={saved ? 'Save changes' : 'Create event'}
          />
        </>
      )}
    </div>
  );
}
