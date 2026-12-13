'use client';

import { useState } from 'react';
import type { LeapView } from '@/lib/leap/types';
import { leagueTitle, nextLeagueName, weekEndDay } from './leapCopy';
import { LeapChestLanes } from './LeapChestLanes';
import { LeapStage, LeapStageBody, LeapStageButton, type LeapStageProps } from './LeapStage';

export type LandedChoice = 'open' | 'plus' | 'later';

function useLandedStage(
  view: LeapView,
  busy: boolean,
  onChoice: (choice: LandedChoice) => void,
): LeapStageProps {
  const next = nextLeagueName(view);
  const end = weekEndDay(view.week.weekKey);
  return {
    leagues: view.leagues.map((league) => league.label),
    from: view.league,
    to: view.league,
    eyebrow: 'Weekly Leap',
    title: 'Goal hit!',
    body: next
      ? `You move up to ${leagueTitle(next)} on ${end}.`
      : 'You keep the top spot.',
    frogLine: 'Open it, open it!',
    celebrate: true,
    panel: (
      <LeapChestLanes view={view} tone="stage" plusRewards={view.isPremium ? undefined : []} />
    ),
    actions: (
      <LeapStageButton onClick={() => !busy && onChoice('open')}>
        {busy ? 'Opening…' : 'Open your gift'}
      </LeapStageButton>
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
  open,
  onChoice,
}: {
  view: LeapView;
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
  const stage = useLandedStage(view, busy, choose);
  return (
    <LeapStage
      {...stage}
      open={open}
      onClose={() => choose('later')}
      label={stage.title}
    />
  );
}
