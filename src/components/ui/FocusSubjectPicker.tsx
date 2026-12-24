'use client';

import { useEffect, useMemo, useState } from 'react';
import useSWR from 'swr';
import { format } from 'date-fns';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronDown, Loader2 } from 'lucide-react';
import { GoalArt } from '@/components/ui/buddy/GoalArt';
import { FrogClock } from '@/components/ui/focus/FrogClock';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { hapticSelect, hapticTick } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import {
  AREA_PREFIX,
  OPEN_FOCUS_ID,
  TAG_PREFIX,
  type FocusSubjectKind,
} from '@/lib/focusSubject';
import styles from './FocusSubjectPicker.module.css';

export type TimerTask = {
  id: string;
  text: string;
  completed: boolean;
  tags?: string[];
  frogodoroSettings?: Record<string, unknown>;
  frogodoroSession?: { date: string; focusTime: number; breakTime: number } | null;
  subjectKind?: FocusSubjectKind;
};

type Area = { id: string; name: string; accent: string; coverImageUrl?: string };
type Tag = { id: string; name: string; color: string };

type TasksResponse = { tasks?: TimerTask[] };
type SubjectsResponse = { areas?: Area[]; tags?: Tag[] };

const CLOSED = 74;
const LIP = 'border border-border bg-card shadow-[0_3px_0_hsl(var(--border))] active:translate-y-[2px] active:shadow-[0_1px_0_hsl(var(--border))] motion-safe:transition-transform motion-safe:duration-100';
const PICKED = 'border-2 border-primary bg-primary/15';

export async function openFocusContainer(
  kind: FocusSubjectKind,
  id: string,
): Promise<TimerTask | null> {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  try {
    const res = await fetch('/api/frogodoro/subject', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, id, timezone }),
    });
    const json = await res.json();
    if (!res.ok || !json?.task) return null;
    return { ...json.task, subjectKind: kind };
  } catch {
    return null;
  }
}

function Mark({ on, busy = false }: { on: boolean; busy?: boolean }) {
  if (busy) return <Loader2 className="size-7 shrink-0 animate-spin text-primary" aria-hidden />;
  return on ? (
    <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Check size={20} strokeWidth={4} /></span>
  ) : (
    <span aria-hidden className="size-8 shrink-0 rounded-full border-[3px] border-muted-foreground/30" />
  );
}

function useBlink(active: boolean) {
  const [blink, setBlink] = useState(false);
  useEffect(() => {
    if (!active) return;
    let timer = 0;
    const next = (shut: boolean) => {
      setBlink(shut);
      timer = window.setTimeout(() => next(!shut), shut ? 130 : 2600 + Math.random() * 2400);
    };
    timer = window.setTimeout(() => next(true), 1700);
    return () => window.clearTimeout(timer);
  }, [active]);
  return blink;
}

export function FocusSubjectCard({
  open,
  openHeight,
  title,
  note,
  minutes,
  currentSubjectId,
  onOpenChange,
  onPick,
}: Readonly<{
  open: boolean;
  openHeight: number;
  title: string;
  note?: string;
  minutes: number;
  currentSubjectId?: string;
  onOpenChange: (open: boolean) => void;
  onPick: (task: TimerTask) => void;
}>) {
  const reduced = useReducedMotion();
  const [tab, setTab] = useState<'goals' | 'areas'>('goals');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [hops, setHops] = useState(0);
  const blink = useBlink(!reduced);
  const timezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', []);
  const today = format(new Date(), 'yyyy-MM-dd');

  const { data: taskData, isLoading: tasksLoading } = useSWR<TasksResponse>(
    `/api/tasks?date=${today}&timezone=${encodeURIComponent(timezone)}`,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const { data: subjectData } = useSWR<SubjectsResponse>(
    open ? '/api/frogodoro/subject' : null,
    (url: string) => fetch(url).then((r) => r.json()),
    { revalidateOnFocus: false },
  );

  const tasks = useMemo(() => (taskData?.tasks ?? []).filter((task) => !task.completed), [taskData?.tasks]);
  const areas = subjectData?.areas ?? [];
  const tags = subjectData?.tags ?? [];
  const openSelected = currentSubjectId === OPEN_FOCUS_ID;

  const picked = (task: TimerTask) => {
    setHops((n) => n + 1);
    onPick(task);
    onOpenChange(false);
  };
  const pickContainer = async (kind: FocusSubjectKind, id: string, key: string) => {
    if (pendingId) return;
    hapticSelect();
    setPendingId(key);
    const task = await openFocusContainer(kind, id);
    setPendingId(null);
    if (task) picked(task);
  };
  const rise = (i: number) => ({
    initial: reduced ? false as const : { opacity: 0, y: -14 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: 0.06 + Math.min(i, 8) * 0.035, duration: 0.24, ease: [0.22, 1, 0.36, 1] as const },
  });

  return (
    <div className={styles.root}>
      <motion.section
        aria-label="Focus on"
        initial={false}
        animate={{ height: open ? openHeight : CLOSED, borderRadius: open ? 30 : 24 }}
        transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 330, damping: 32 }}
        className="relative flex w-full flex-col overflow-hidden border border-border bg-card text-foreground shadow-[0_4px_0_hsl(var(--border))]"
      >
        <button
          type="button"
          data-hint={open ? undefined : 'focus-subject'}
          aria-expanded={open}
          aria-label={`Focus on ${title}. ${open ? 'Close the list' : 'Change'}`}
          onClick={() => {
            hapticTick();
            onOpenChange(!open);
          }}
          className={cn('flex h-[72px] w-full shrink-0 items-center rounded-[inherit] pr-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary', styles.header)}
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-bold text-muted-foreground">Focus on{note && !open ? ` · ${note}` : ''}</span>
            <span dir="auto" className="block truncate text-start text-[21px] font-black leading-tight">{title}</span>
          </span>
          <motion.span
            aria-hidden
            initial={false}
            animate={{ rotate: open ? 180 : 0 }}
            className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary"
          >
            <ChevronDown size={22} strokeWidth={3.4} />
          </motion.span>
        </button>

        <AnimatePresence>
          {open && (
            <motion.div key="list" exit={{ opacity: 0, transition: { duration: 0.12 } }} className="flex min-h-0 flex-1 flex-col pt-2">
              <motion.div {...rise(0)} role="group" aria-label="What to show" className="mx-3 flex shrink-0 rounded-[18px] bg-muted p-1 text-[16px] font-extrabold">
                {(['goals', 'areas'] as const).map((id) => (
                  <button
                    key={id}
                    type="button"
                    data-hint={id === 'areas' ? 'focus-areas' : undefined}
                    aria-pressed={tab === id}
                    onClick={() => {
                      hapticTick();
                      setTab(id);
                    }}
                    className={cn('h-11 flex-1 rounded-[15px] focus-visible:outline-primary', tab === id ? 'bg-card shadow-[0_2px_0_hsl(var(--border))]' : 'text-muted-foreground')}
                  >
                    {id === 'goals' ? 'Today’s goals' : 'Areas and tags'}
                  </button>
                ))}
              </motion.div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 pt-3">
                {tab === 'goals' ? (
                  tasksLoading ? (
                    <div className="grid h-28 place-items-center" role="status"><Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading goals" /></div>
                  ) : tasks.length ? (
                    <ul className="flex flex-col gap-[9px]">
                      {tasks.map((task, i) => {
                        const on = currentSubjectId === task.id;
                        return (
                          <motion.li key={task.id} {...rise(i + 1)}>
                            <button
                              type="button"
                              data-hint="focus-subject"
                              aria-pressed={on}
                              onClick={() => {
                                hapticSelect();
                                if (on) onOpenChange(false);
                                else picked({ ...task, subjectKind: 'task' });
                              }}
                              className={cn('flex min-h-[66px] w-full items-center gap-3 rounded-[21px] px-3 py-2 text-left focus-visible:outline-primary', on ? PICKED : LIP)}
                            >
                              <GoalArt text={task.text} />
                              <span dir="auto" className="line-clamp-2 min-w-0 flex-1 text-start text-[17px] font-extrabold leading-tight [overflow-wrap:anywhere]">{task.text}</span>
                              <Mark on={on} />
                            </button>
                          </motion.li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="px-4 py-10 text-center text-[16px] font-bold text-muted-foreground">No goals left for today.</p>
                  )
                ) : (
                  <>
                    {areas.length > 0 && (
                      <div className="grid grid-cols-2 gap-3">
                        {areas.map((area, i) => {
                          const key = `area:${area.id}`;
                          const on = currentSubjectId === `${AREA_PREFIX}${area.id}`;
                          return (
                            <motion.button
                              key={area.id}
                              {...rise(i)}
                              type="button"
                              data-hint="focus-subject"
                              aria-pressed={on}
                              onClick={() => (on ? onOpenChange(false) : void pickContainer('area', area.id, key))}
                              className={cn('relative rounded-[24px] p-2.5 text-left focus-visible:outline-primary', on ? PICKED : LIP)}
                            >
                              <span className="block h-[72px] overflow-hidden rounded-[16px]" style={{ backgroundColor: area.accent }}>
                                {area.coverImageUrl && (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={area.coverImageUrl} alt="" className="h-full w-full object-cover" />
                                )}
                              </span>
                              {(on || pendingId === key) && <span className="absolute right-1 top-1 rounded-full bg-card p-0.5"><Mark on={on} busy={pendingId === key} /></span>}
                              <span dir="auto" className="mt-2 block text-start text-[17px] font-black leading-tight">{area.name}</span>
                            </motion.button>
                          );
                        })}
                      </div>
                    )}
                    {tags.length > 0 && (
                      <>
                        <h3 className="mb-2.5 mt-5 text-[17px] font-black first:mt-0">Tags</h3>
                        <div className="flex flex-wrap gap-2.5">
                          {tags.map((tag) => {
                            const key = `tag:${tag.id}`;
                            const on = currentSubjectId === `${TAG_PREFIX}${tag.id}`;
                            return (
                              <button
                                key={tag.id}
                                type="button"
                                data-hint="focus-subject-tag"
                                data-tag-id={tag.id}
                                aria-pressed={on}
                                onClick={() => (on ? onOpenChange(false) : void pickContainer('tag', tag.id, key))}
                                className={cn('flex min-h-12 max-w-full items-center gap-2 rounded-full px-4 text-[16px] font-extrabold focus-visible:outline-primary', on ? PICKED : LIP)}
                              >
                                {pendingId === key
                                  ? <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden />
                                  : <span aria-hidden className="size-3.5 shrink-0 rounded-full" style={{ backgroundColor: tag.color }} />}
                                <span dir="auto" className="truncate">{tag.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                    {subjectData && !areas.length && !tags.length && (
                      <p className="px-4 py-10 text-center text-[16px] font-bold text-muted-foreground">You have no areas or tags yet.</p>
                    )}
                  </>
                )}
              </div>

              <motion.div {...rise(5)} className="shrink-0 border-t border-border bg-card p-3">
                <button
                  type="button"
                  data-hint="focus-subject"
                  aria-pressed={openSelected}
                  onClick={() => (openSelected ? onOpenChange(false) : void pickContainer('open', '', 'open'))}
                  className={cn('flex h-[68px] w-full items-center gap-3 rounded-[21px] px-3 text-left focus-visible:outline-primary', openSelected ? PICKED : 'bg-primary/10 active:bg-primary/20')}
                >
                  <FrogClock minutes={15} className="size-[50px]" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[17px] font-black leading-tight">Just focus</span>
                    <span className="block text-[14px] font-bold text-muted-foreground">No goal, only the timer</span>
                  </span>
                  <Mark on={openSelected} busy={pendingId === 'open'} />
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>
      <span aria-hidden className={styles.clock}>
        <span key={hops} className={hops ? styles.hop : styles.arrive}>
          <FrogClock minutes={((minutes - 0.001) % 60) + 0.001} blink={blink} className="size-full" />
        </span>
      </span>
    </div>
  );
}
