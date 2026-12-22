'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { SWRConfig } from 'swr';
import { useTheme } from 'next-themes';
import { Play } from 'lucide-react';
import TaskCard from '@/components/board/TaskCard';
import type { Task } from '@/components/board/helpers';
import { LeapLeaguePage } from '@/components/leap/LeapLeagueCard';
import { ClimbMoment } from '@/components/leap/moments/ClimbMoment';
import { GoalMoment } from '@/components/leap/moments/GoalMoment';
import { JoinMoment } from '@/components/leap/moments/JoinMoment';
import { PlusMoment } from '@/components/leap/moments/PlusMoment';
import { WeekMoment } from '@/components/leap/moments/WeekMoment';
import { LeapSandboxContext } from '@/components/leap/useLeapClaim';
import { enqueueQuestRewardReveal, useQuestRevealActive } from '@/components/ui/questRewardReveal';
import {
  LEAP_LAB_JOINS,
  LEAP_LAB_RESULTS,
  LEAP_LAB_SCENARIOS,
  sampleLeapBoard,
} from '@/lib/leap/labScenarios';
import { leapViewKey } from '@/lib/leap/viewKey';
import type { LeapView } from '@/lib/leap/types';
import { cn } from '@/lib/utils';

type LabMoment = { kind: 'join' | 'goal' | 'week' | 'climb' | 'plus' | 'flow'; index: number };

const GOAL_MOMENTS = [
  { label: 'Free player', id: 'chest-ready' },
  { label: 'Plus member', id: 'chest-plus-ready' },
];

const CLIMBED_FROM = 9;

const SAMPLE_TAGS = [
  { id: 'lab-fitness', name: 'Fitness', color: '#8b5cf6' },
  { id: 'lab-mind', name: 'Mindfulness', color: '#ec4899' },
  { id: 'lab-home', name: 'Home', color: '#3b82f6' },
];

const SAMPLE_TASKS: Array<{ label: string; task: Task; repeating: boolean }> = [
  {
    label: 'Repeating, with a streak',
    repeating: true,
    task: { id: 'lab-walk', text: 'Morning walk', order: 0, type: 'weekly', streak: 6, startTime: '07:30', tags: ['lab-fitness'] },
  },
  {
    label: 'Repeating, done today',
    repeating: true,
    task: { id: 'lab-read', text: 'Read 10 pages', order: 1, type: 'weekly', completed: true, tags: ['lab-mind', 'lab-home'] },
  },
  {
    label: 'One-off task (no lily)',
    repeating: false,
    task: { id: 'lab-call', text: 'Call the dentist', order: 2, type: 'regular', startTime: '10:00', tags: ['lab-home'] },
  },
];

function Frame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex w-[390px] max-w-full shrink-0 flex-col gap-2">
      <p className="px-1 text-[12px] font-black uppercase tracking-[0.06em] text-muted-foreground">
        {label}
      </p>
      <div className="rounded-[28px] border border-border/70 bg-background p-3 shadow-sm">
        {children}
      </div>
    </div>
  );
}

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-[18px] font-black text-foreground">{title}</h2>
        {note && <p className="text-[13px] font-semibold text-muted-foreground">{note}</p>}
      </div>
      <div className="flex flex-wrap gap-5">{children}</div>
    </section>
  );
}

function ScenarioData({ view, children }: { view: LeapView; children: ReactNode }) {
  return (
    <SWRConfig
      value={{
        provider: () => new Map(),
        fallback: { [leapViewKey()]: view, '/api/leap/board?near=1': { board: sampleLeapBoard(view) } },
        revalidateOnMount: false,
        revalidateIfStale: false,
        revalidateOnFocus: false,
      }}
    >
      <LeapSandboxContext.Provider value>{children}</LeapSandboxContext.Provider>
    </SWRConfig>
  );
}

export function AdminLeapLab() {
  const { resolvedTheme, setTheme } = useTheme();
  const [catalog, setCatalog] = useState<Record<string, unknown>>({});
  const [moment, setMoment] = useState<LabMoment | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    void fetch('/api/admin/leap')
      .then((res) => res.json())
      .then((payload) => {
        const entries = (payload.catalog ?? []).map((item: { id: string }) => [item.id, item]);
        setCatalog(Object.fromEntries(entries));
      })
      .catch(() => {});
  }, []);

  const scenarios = useMemo(
    () =>
      LEAP_LAB_SCENARIOS.map((entry) => ({
        ...entry,
        view: { ...entry.view, rewardCatalog: catalog },
      })),
    [catalog],
  );
  const joins = useMemo(
    () =>
      LEAP_LAB_JOINS.map((entry) => ({
        ...entry,
        view: { ...entry.view, rewardCatalog: catalog },
      })),
    [catalog],
  );
  const viewOf = (id: string) => scenarios.find((entry) => entry.id === id)?.view;
  const goalViews = GOAL_MOMENTS.map((entry) => viewOf(entry.id));
  const freeView = goalViews[0] ? { ...goalViews[0], isPremium: false } : undefined;
  const openedView = freeView
    ? { ...freeView, week: { ...freeView.week, chest: { ...freeView.week.chest, claimed: true } } }
    : undefined;
  const freeFlies = freeView?.week.chest.rewards.find((reward) => reward.type === 'FLIES');
  const resultView = scenarios[2]?.view;

  const [flow, setFlow] = useState<'reveal' | null>(null);
  const revealActive = useQuestRevealActive();
  const [revealSeen, setRevealSeen] = useState(false);

  const play = (next: LabMoment) => {
    setMoment(next);
    setOpen(true);
  };
  const close = () => setOpen(false);

  useEffect(() => {
    if (flow !== 'reveal') return;
    if (revealActive) {
      setRevealSeen(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setFlow(null);
      setMoment({ kind: 'plus', index: 0 });
      setOpen(true);
    }, revealSeen ? 700 : 2600);
    return () => window.clearTimeout(timer);
  }, [flow, revealActive, revealSeen]);

  const openFlowGift = () => {
    setRevealSeen(false);
    setFlow('reveal');
    window.setTimeout(() => {
      enqueueQuestRewardReveal(
        { fliesGranted: Math.max(1, freeFlies?.amount ?? 25) },
        { catalog: {}, isPremium: false },
      );
    }, 350);
  };

  const groups: Array<{ title: string; note: string; items: Array<{ label: string; value: LabMoment }> }> = [
    {
      title: 'Join',
      note: 'Once, after the first task.',
      items: joins.map((entry, index) => ({ label: entry.label, value: { kind: 'join', index } })),
    },
    {
      title: 'Climb',
      note: 'At most once a week: 5 places up, or into the top 3.',
      items: [{ label: `From #${CLIMBED_FROM}`, value: { kind: 'climb', index: 0 } }],
    },
    {
      title: 'Weekly goal',
      note: 'Once a week, when the goal is reached.',
      items: GOAL_MOMENTS.map((entry, index) => ({ label: entry.label, value: { kind: 'goal', index } })),
    },
    {
      title: 'Plus gift',
      note: 'Right after the free gift opens. At most once a week, and it rests for 28 days after two passes.',
      items: [
        { label: 'On its own', value: { kind: 'plus', index: 0 } },
        { label: 'Whole flow: goal, gift, Plus', value: { kind: 'flow', index: 0 } },
      ],
    },
    {
      title: 'New week',
      note: 'Only shown after moving up, or when a gift is still waiting.',
      items: LEAP_LAB_RESULTS.map((entry, index) => ({ label: entry.label, value: { kind: 'week', index } })),
    },
  ];

  return (
    <div className="mx-auto max-w-[1300px] space-y-10 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-2xl font-black text-foreground">Leap Lab</h1>
            <p className="text-sm text-muted-foreground">
              Every Leap surface, in every state, with sample data. Nothing here touches your account.
            </p>
          </div>
        </div>
        <div className="flex gap-1 rounded-xl bg-muted/60 p-1">
          {(['light', 'dark'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setTheme(mode)}
              className={cn(
                'rounded-lg px-3 py-1.5 text-[13px] font-black capitalize transition',
                resolvedTheme === mode
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground',
              )}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      <Section title="Leap page" note="The Leap tab in every state.">
        {scenarios.map((entry) => (
          <Frame key={entry.id} label={entry.label}>
            <ScenarioData view={entry.view}>
              <LeapLeaguePage />
            </ScenarioData>
          </Frame>
        ))}
      </Section>

      <Section title="Task rows" note="Repeating tasks lead their detail line with your current Lily stage; one-off tasks don't.">
        {SAMPLE_TASKS.map((entry) => (
          <Frame key={entry.task.id} label={entry.label}>
            <TaskCard
              dragId={entry.task.id}
              task={entry.task}
              menuOpen={false}
              onToggleMenu={() => {}}
              onGrab={() => {}}
              userTags={SAMPLE_TAGS}
              isRepeating={entry.repeating}
              showStreak
              isToday
              disableDrag
            />
          </Frame>
        ))}
      </Section>

      <Section title="Full-screen moments" note="Tap one to play it full screen, with sound.">
        {groups.map((group) => (
          <div key={group.title} className="flex w-[280px] max-w-full flex-col gap-2">
            <h3 className="text-[15px] font-black text-foreground">{group.title}</h3>
            <p className="text-[12.5px] font-semibold text-muted-foreground">{group.note}</p>
            {group.items.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => play(item.value)}
                className="flex min-h-11 items-center gap-2 rounded-xl bg-muted/70 px-3 py-2 text-left text-[13px] font-black text-foreground hover:bg-muted"
              >
                <Play className="size-3 shrink-0 fill-current" />
                {item.label}
              </button>
            ))}
          </div>
        ))}
      </Section>

      {moment?.kind === 'join' && joins[moment.index] && (
        <JoinMoment join={joins[moment.index].join} view={joins[moment.index].view} open={open} onClose={close} />
      )}
      {moment?.kind === 'climb' && freeView && (
        <ClimbMoment
          view={freeView}
          climb={{ board: sampleLeapBoard(freeView), from: CLIMBED_FROM }}
          open={open}
          onClose={close}
        />
      )}
      {moment?.kind === 'goal' && goalViews[moment.index] && (
        <GoalMoment view={goalViews[moment.index]!} open={open}
          onChoice={(choice) => (choice === 'plus' ? play({ kind: 'plus', index: 0 }) : close())} />
      )}
      {moment?.kind === 'flow' && freeView && (
        <GoalMoment
          view={freeView}
          open={open}
          onChoice={(choice) => {
            close();
            if (choice === 'open') openFlowGift();
          }}
        />
      )}
      {moment?.kind === 'plus' && openedView && <PlusMoment view={openedView} open={open} onClose={close} />}
      {moment?.kind === 'week' && resultView && LEAP_LAB_RESULTS[moment.index] && (
        <WeekMoment
          key={moment.index}
          result={LEAP_LAB_RESULTS[moment.index].result}
          view={resultView}
          open={open}
          onClose={close}
          onPlus={close}
        />
      )}
    </div>
  );
}
