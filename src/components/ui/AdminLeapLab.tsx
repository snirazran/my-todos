'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { SWRConfig } from 'swr';
import { useTheme } from 'next-themes';
import { Play } from 'lucide-react';
import TaskCard from '@/components/board/TaskCard';
import type { Task } from '@/components/board/helpers';
import { LeapLeaguePage } from '@/components/leap/LeapLeagueCard';
import { LeapDayContent, LeapDaySheet } from '@/components/leap/LeapDaySheet';
import { LeapJoinContent, LeapJoinSheet } from '@/components/leap/LeapJoinSheet';
import { LeapLandedContent, LeapLandedSheet } from '@/components/leap/LeapLandedSheet';
import { LeapPlusGiftContent, LeapPlusGiftSheet } from '@/components/leap/LeapPlusGiftSheet';
import type { LeapPlusPitchKind } from '@/components/leap/leapPlusPitch';
import { LeapSandboxContext } from '@/components/leap/useLeapClaim';
import { enqueueQuestRewardReveal, useQuestRevealActive } from '@/components/ui/questRewardReveal';
import {
  LEAP_LAB_JOINS,
  LEAP_LAB_RESULTS,
  LEAP_LAB_SCENARIOS,
  sampleLeapBoard,
} from '@/lib/leap/labScenarios';
import { leapViewKey } from '@/lib/leap/viewKey';
import type { LeapView, LeapWeekResult } from '@/lib/leap/types';
import { cn } from '@/lib/utils';

type MomentPick =
  | { kind: 'join'; index: number }
  | { kind: 'landed'; index: number }
  | { kind: 'result'; index: number }
  | { kind: 'plus'; index: number };

const PLUS_MOMENTS: Array<{ label: string; kind: LeapPlusPitchKind }> = [
  { label: 'Right after the free gift opens', kind: 'opened' },
  { label: 'Monday, after moving up', kind: 'promoted' },
];

const LANDED_MOMENTS = [
  { label: 'Free player', id: 'chest-ready' },
  { label: 'Plus member', id: 'chest-plus-ready' },
];

function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex h-[780px] w-[390px] max-w-full shrink-0 flex-col overflow-hidden rounded-[40px] border-[6px] border-foreground/85 bg-background shadow-xl">
      {children}
    </div>
  );
}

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
        fallback: { [leapViewKey()]: view, '/api/leap/board': { board: sampleLeapBoard(view) } },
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
  const [result, setResult] = useState<LeapWeekResult | null>(null);
  const [joinIndex, setJoinIndex] = useState<number | null>(null);
  const [landedIndex, setLandedIndex] = useState<number | null>(null);
  const [plusIndex, setPlusIndex] = useState<number | null>(null);
  const [pick, setPick] = useState<MomentPick>({ kind: 'join', index: 0 });
  const [pickKey, setPickKey] = useState(0);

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
  const resultView = scenarios[2]?.view;
  const joins = useMemo(
    () =>
      LEAP_LAB_JOINS.map((entry) => ({
        ...entry,
        view: { ...entry.view, rewardCatalog: catalog },
      })),
    [catalog],
  );
  const openJoin = joinIndex === null ? null : joins[joinIndex];
  const landedViews = LANDED_MOMENTS.map(
    (moment) => scenarios.find((entry) => entry.id === moment.id)?.view,
  );
  const openLanded = landedIndex === null ? null : landedViews[landedIndex];
  const plusView = landedViews[0] ? { ...landedViews[0], isPremium: false } : undefined;
  const [flow, setFlow] = useState<'landed' | 'reveal' | 'plus' | null>(null);
  const revealActive = useQuestRevealActive();
  const [revealSeen, setRevealSeen] = useState(false);
  const flowFlies = plusView?.week.chest.rewards.find((reward) => reward.type === 'FLIES');
  const flowOpenedView = plusView
    ? { ...plusView, week: { ...plusView.week, chest: { ...plusView.week.chest, claimed: true } } }
    : undefined;

  useEffect(() => {
    if (flow !== 'reveal') return;
    if (revealActive) {
      setRevealSeen(true);
      return;
    }
    const timer = window.setTimeout(() => setFlow('plus'), revealSeen ? 700 : 2600);
    return () => window.clearTimeout(timer);
  }, [flow, revealActive, revealSeen]);

  const startFlow = () => {
    setRevealSeen(false);
    setFlow('landed');
  };
  const choose = (next: MomentPick) => {
    setPick(next);
    setPickKey((key) => key + 1);
  };
  const playPick = () => {
    if (pick.kind === 'join') setJoinIndex(pick.index);
    else if (pick.kind === 'landed') setLandedIndex(pick.index);
    else if (pick.kind === 'plus') setPlusIndex(pick.index);
    else setResult(LEAP_LAB_RESULTS[pick.index]?.result ?? null);
  };
  const moments: Array<{ label: string; value: MomentPick }> = [
    ...joins.map((entry, index) => ({
      label: `Join: ${entry.label}`,
      value: { kind: 'join' as const, index },
    })),
    ...LANDED_MOMENTS.map((entry, index) => ({
      label: `Goal hit: ${entry.label}`,
      value: { kind: 'landed' as const, index },
    })),
    ...LEAP_LAB_RESULTS.map((entry, index) => ({
      label: `Results: ${entry.label}`,
      value: { kind: 'result' as const, index },
    })),
    ...PLUS_MOMENTS.map((entry, index) => ({
      label: `Plus gift: ${entry.label}`,
      value: { kind: 'plus' as const, index },
    })),
  ];
  const samePick = (a: MomentPick, b: MomentPick) => JSON.stringify(a) === JSON.stringify(b);
  const renderMoment = (wide: boolean) => {
    const key = `${pickKey}-${wide ? 'web' : 'phone'}`;
    if (pick.kind === 'join' && joins[pick.index]) {
      return (
        <LeapJoinContent
          key={key}
          join={joins[pick.index].join}
          view={joins[pick.index].view}
          active
          quiet
          wide={wide}
          onClose={() => {}}
        />
      );
    }
    const landedView = pick.kind === 'landed' ? landedViews[pick.index] : undefined;
    if (landedView) {
      return (
        <LeapLandedContent key={key} view={landedView} active quiet wide={wide} onChoice={() => {}} />
      );
    }
    if (pick.kind === 'plus' && plusView && PLUS_MOMENTS[pick.index]) {
      return (
        <LeapPlusGiftContent key={key} view={plusView} kind={PLUS_MOMENTS[pick.index].kind} active quiet wide={wide} />
      );
    }
    if (pick.kind === 'result' && LEAP_LAB_RESULTS[pick.index]) {
      return (
        <LeapDayContent
          key={key}
          result={LEAP_LAB_RESULTS[pick.index].result}
          view={resultView}
          active
          quiet
          wide={wide}
          onClose={() => {}}
        />
      );
    }
    return null;
  };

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

      <section className="space-y-3">
        <div>
          <h2 className="text-[18px] font-black text-foreground">Full-screen moments</h2>
          <p className="text-[13px] font-semibold text-muted-foreground">
            Joining the league (once, first habit), hitting the weekly goal (the chest), the Monday results (once a week), and the Plus gift (at most once every 7 days, never for Plus members). Play opens the real full-screen version.
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-6">
          <PhoneFrame>{renderMoment(false)}</PhoneFrame>
          <div className="flex max-w-[360px] flex-col gap-2">
            {moments.map((moment) => (
              <button
                key={moment.label}
                type="button"
                onClick={() => choose(moment.value)}
                className={cn(
                  'rounded-xl px-3 py-2 text-left text-[13px] font-black transition',
                  samePick(pick, moment.value)
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted/70 text-foreground hover:bg-muted',
                )}
              >
                {moment.label}
              </button>
            ))}
            <button
              type="button"
              onClick={playPick}
              className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-foreground px-3.5 py-2 text-[12.5px] font-black text-background"
            >
              <Play className="h-3 w-3 fill-current" />
              Play full screen
            </button>
            <button
              type="button"
              onClick={startFlow}
              disabled={!plusView}
              className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#7a5410] px-3.5 py-2 text-[12.5px] font-black text-[#ffe9a8] disabled:opacity-40"
            >
              <Play className="h-3 w-3 fill-current" />
              Play the free player flow
            </button>
            <p className="max-w-[300px] text-[11.5px] font-semibold leading-snug text-muted-foreground">
              Goal hit → open the gift → reward reveal (flies only, so no real gift box is opened) → the Plus gift screen.
            </p>
          </div>
        </div>
        <p className="pt-2 text-[12px] font-black uppercase tracking-[0.06em] text-muted-foreground">
          Web (1024px and wider)
        </p>
        <div className="relative flex h-[640px] w-full max-w-[1180px] flex-col overflow-hidden rounded-[20px] border-[6px] border-foreground/85 bg-background shadow-xl">
          {renderMoment(true)}
        </div>
      </section>

      {openJoin && (
        <LeapJoinSheet
          join={openJoin.join}
          view={openJoin.view}
          open={!!openJoin}
          onClose={() => setJoinIndex(null)}
        />
      )}

      {openLanded && (
        <LeapLandedSheet view={openLanded} open={!!openLanded} onChoice={() => setLandedIndex(null)} />
      )}

      {plusIndex !== null && plusView && PLUS_MOMENTS[plusIndex] && (
        <LeapPlusGiftSheet
          view={plusView}
          kind={PLUS_MOMENTS[plusIndex].kind}
          open
          onClose={() => setPlusIndex(null)}
        />
      )}

      {flow === 'landed' && plusView && (
        <LeapLandedSheet
          view={plusView}
          open
          onChoice={(choice) => {
            if (choice !== 'open') {
              setFlow(null);
              return;
            }
            setFlow('reveal');
            window.setTimeout(() => {
              enqueueQuestRewardReveal(
                { fliesGranted: Math.max(1, flowFlies?.amount ?? 25) },
                { catalog: {}, isPremium: false },
              );
            }, 350);
          }}
        />
      )}

      {flow === 'plus' && flowOpenedView && (
        <LeapPlusGiftSheet view={flowOpenedView} kind="opened" open onClose={() => setFlow(null)} />
      )}

      {result && (
        <LeapDaySheet
          result={result}
          view={resultView}
          open={!!result}
          onClose={() => setResult(null)}
        />
      )}
    </div>
  );
}
