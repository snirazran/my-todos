'use client';

import { useState } from 'react';
import useSWRInfinite from 'swr/infinite';
import { Lock, MessageCircleHeart, PenLine, Trash2 } from 'lucide-react';
import { HOME_CARD_SURFACE } from '@/components/ui/taskSurfaces';
import { type JournalEntry, type JournalPage } from '@/lib/journal';
import { cn, getZonedToday } from '@/lib/utils';
import { JournalComposer } from './JournalComposer';
import { JournalIcon, MoodFace } from './JournalIcons';

const endpoint = '/api/quests/journal';

async function fetchPage([url]: [string, string]): Promise<JournalPage> {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error('Could not load journal');
  return response.json();
}

function dayLabel(day: string) {
  if (day === getZonedToday(Intl.DateTimeFormat().resolvedOptions().timeZone)) return 'Today';
  return new Date(day + 'T12:00:00').toLocaleDateString(undefined, {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  });
}

export function JournalPanel({ userId }: { userId: string }) {
  const { data, error, isValidating, setSize, mutate } = useSWRInfinite<JournalPage>(
    (index, previous: JournalPage | null) => {
      if (index && !previous?.nextCursor) return null;
      return [index ? `${endpoint}?before=${previous?.nextCursor}` : endpoint, userId];
    },
    fetchPage,
    { revalidateOnFocus: false, revalidateFirstPage: false, revalidateOnMount: true, dedupingInterval: 0 },
  );
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const entries = data?.flatMap(page => page.entries) ?? [];

  async function remove(id: string) {
    setDeleting(true);
    setDeleteError(false);
    try {
      const response = await fetch(`${endpoint}?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!response.ok) throw new Error();
      setConfirmId(null);
      await mutate();
    } catch {
      setDeleteError(true);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div data-sentry-block className="space-y-5">
      <div>
        <div className="grid grid-cols-2 gap-3">
          <JournalComposer mode="mood" onSaved={() => void mutate()}>
            <button type="button" className={cn(HOME_CARD_SURFACE, 'flex min-h-16 items-center justify-center gap-2 px-1 text-sm font-bold hover:bg-accent active:translate-y-0.5 narrow:flex-col narrow:gap-0 narrow:py-2')}>
              <MoodFace mood="Good" className="w-9" />Check in
            </button>
          </JournalComposer>
          <JournalComposer mode="note" onSaved={() => void mutate()}>
            <button type="button" className={cn(HOME_CARD_SURFACE, 'flex min-h-16 items-center justify-center gap-2 px-1 text-sm font-bold hover:bg-accent active:translate-y-0.5 narrow:flex-col narrow:gap-0 narrow:py-2')}>
              <JournalIcon className="size-9" />Write a note
            </button>
          </JournalComposer>
        </div>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-foreground/70">
          <Lock aria-hidden size={13} />Only you can see your journal
        </p>
      </div>
      {!data && !error && <p role="status" className="py-8 text-center font-bold">Opening your journal…</p>}
      {data && !entries.length && !error && (
        <div className="mx-auto max-w-xs py-10 text-center">
          <JournalIcon className="mx-auto mb-4 size-20" />
          <h3 className="text-xl font-black tracking-tight">Your first page is open</h3>
          <p className="mt-2 text-sm font-medium text-foreground/70">Start with a mood or a few words. Your private quest answers will appear here too.</p>
        </div>
      )}
      {entries.map((entry, index) => (
        <div key={entry.id}>
          {entry.dayKey !== entries[index - 1]?.dayKey && (
            <h3 className="mb-2 px-1 text-[17px] font-black tracking-tight">{dayLabel(entry.dayKey)}</h3>
          )}
          <article className={cn(HOME_CARD_SURFACE, 'px-4 pb-4 pt-2')}>
            <div className="flex items-center gap-2">
              {entry.kind === 'mood' ? <MoodFace mood={entry.mood} className="w-10" /> :
                entry.kind === 'note' ? <PenLine size={20} className="text-primary" /> : <MessageCircleHeart size={20} className="text-primary" />}
              <h4 className="text-sm font-black">{entry.kind === 'mood' ? entry.mood : entry.kind === 'note' ? 'Note' : 'Quest'}</h4>
              <time className="ml-auto text-xs font-semibold tabular-nums text-muted-foreground" dateTime={entry.createdAt}>
                {new Date(entry.createdAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
              </time>
              <button type="button" aria-label="Delete entry" disabled={deleting} aria-expanded={entry.id === confirmId}
                onClick={() => { setConfirmId(entry.id === confirmId ? null : entry.id); setDeleteError(false); }}
                className="-mr-2 grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                <Trash2 size={17} aria-hidden />
              </button>
            </div>
            <EntryBody entry={entry} />
            {confirmId === entry.id && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3 text-sm font-bold">
                <span className="mr-auto">Delete this entry?</span>
                <button type="button" disabled={deleting} onClick={() => setConfirmId(null)} className="min-h-11 rounded-xl bg-muted px-3">Keep</button>
                <button type="button" disabled={deleting} onClick={() => void remove(entry.id)} className="min-h-11 rounded-xl bg-red-700 px-3 text-white">{deleting ? 'Deleting…' : 'Delete'}</button>
                {deleteError && <p role="alert" className="w-full text-red-700 dark:text-red-300">Couldn’t delete this entry. Try again.</p>}
              </div>
            )}
          </article>
        </div>
      ))}
      {error ? (
        <div role="alert" className="text-center text-sm font-semibold">
          Couldn’t load your journal.
          <button type="button" onClick={() => void mutate()} className="min-h-11 px-2 font-bold text-primary underline">Try again</button>
        </div>
      ) : data?.[data.length - 1]?.nextCursor && (
        <button type="button" onClick={() => void setSize(data.length + 1)} disabled={isValidating}
          className="min-h-12 w-full rounded-xl font-bold text-primary hover:bg-primary/10">
          {isValidating ? 'Loading…' : 'Show earlier entries'}
        </button>
      )}
    </div>
  );
}

function EntryBody({ entry }: { entry: JournalEntry }) {
  return (
    <>
      {entry.kind === 'mood' && entry.tags.length > 0 && (
        <p className="mt-1 text-sm font-bold text-primary [overflow-wrap:anywhere]">
          {entry.tags.map((tag, index) => <span key={tag}>{index > 0 && ' · '}<bdi>{tag}</bdi></span>)}
        </p>
      )}
      {'question' in entry && (
        <p className="mt-1 font-bold leading-snug [overflow-wrap:anywhere]">{entry.question}</p>
      )}
      {entry.kind === 'checkin' && (
        <p className="mt-1 font-semibold [overflow-wrap:anywhere]">
          {entry.optionEmoji} {entry.optionLabel || ['Rough', 'Meh', 'Okay', 'Good', 'Great'][Number(entry.optionId) - 1] || entry.optionId}
        </p>
      )}
      {entry.text && <p dir="auto" className="mt-1 whitespace-pre-wrap text-[15px] font-medium leading-relaxed [overflow-wrap:anywhere]">{entry.text}</p>}
    </>
  );
}
