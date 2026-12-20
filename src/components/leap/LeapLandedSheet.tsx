'use client';

import { useState } from 'react';
import type { LeapView } from '@/lib/leap/types';
import { leagueName, leagueTitle, leapRule, nextLeagueName, weekEndDay } from './leapCopy';
import { LeapProgress } from './LeapProgress';
import { LeapChestLanes } from './LeapChestLanes';
import { LeapStage, LeapStageBody, LeapStageButton, type LeapStageProps } from './LeapStage';

export type LandedChoice = 'open' | 'plus' | 'later';

function useLandedStage(
  view: LeapView,
  busy: boolean,
  onChoice: (choice: LandedChoice) => void,
  from?: number,
): LeapStageProps {
  const next = nextLeagueName(view);
  const end = weekEndDay(view.week.weekKey);
  return {
    leagues: view.leagues.map((league) => league.label),
    from: view.league,
    to: next ? view.league + 1 : view.league,
    eyebrow: 'Weekly Leap',
    showImmediately: true,
    title: next ? 'Promotion secured!' : 'Top league secured!',
    body: next
      ? `You move up to ${leagueTitle(next)} on ${end}.`
      : 'You keep your place in the top league.',
    frogLine: 'Open it, open it!',
    celebrate: true,
    panel: (
      <div className="space-y-3">
        {from !== undefined && <LeapProgress view={view} from={from} />}
        <LeapChestLanes view={view} tone="stage" plusRewards={view.isPremium ? undefined : []} />
      </div>
    ),
    actions: (
      <>
        <LeapStageButton onClick={() => !busy && onChoice('open')}>
          {busy ? 'Opening…' : 'Open your gift'}
        </LeapStageButton>
        <button type="button" className="min-h-10 font-bold text-[color:var(--leap-ink)] underline underline-offset-4" disabled={busy} onClick={() => onChoice('later')}>
          Later
        </button>
      </>
    ),
  };
}

export function LeapLandedContent({
  view,
  active,
  onChoice,
  quiet = false,
  wide = false,
}: {
  view: LeapView;
  active: boolean;
  onChoice: (choice: LandedChoice) => void;
  quiet?: boolean;
  wide?: boolean;
}) {
  const stage = useLandedStage(view, false, onChoice);
  return <LeapStageBody {...stage} active={active} quiet={quiet} wide={wide} />;
}

export function LeapLandedSheet({
  view,
  from,
  open,
  onChoice,
}: {
  view: LeapView;
  from?: number;
  open: boolean;
  onChoice: (choice: LandedChoice) => Promise<void> | void;
}) {
  const [busy, setBusy] = useState(false);
  const choose = (choice: LandedChoice) => {
    if (choice !== 'open') {
      void onChoice(choice);
      return;
    }
    setBusy(true);
    void Promise.resolve(onChoice(choice)).finally(() => setBusy(false));
  };
  const stage = useLandedStage(view, busy, choose, from);
  return (
    <LeapStage
      {...stage}
      open={open}
      onClose={() => choose('later')}
      label={stage.title}
    />
  );
}

export function LeapProgressSheet({ view, from, open, onClose }: {
  view: LeapView;
  from: number;
  open: boolean;
  onClose: () => void;
}) {
  const title = leagueTitle(leagueName(view));
  return (
    <LeapStage
      open={open}
      label={title}
      onClose={onClose}
      leagues={view.leagues.map((league) => league.label)}
      from={view.league}
      to={view.league}
      title={title}
      body={leapRule(view)}
      frogLine={view.week.hops > from ? 'Look how far we jumped!' : 'Our week so far!'}
      celebrate={false}
      showImmediately
      panel={<LeapProgress view={view} from={from} />}
      actions={<LeapStageButton onClick={onClose}>Back to tasks</LeapStageButton>}
    />
  );
}
