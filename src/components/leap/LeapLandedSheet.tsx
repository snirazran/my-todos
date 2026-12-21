'use client';

import { useState } from 'react';
import type { LeapView } from '@/lib/leap/types';
import { leapFocus } from '@/lib/plus/rewards';
import { useUIStore } from '@/lib/uiStore';
import { leagueName, leagueTitle, leagueProgress, nextLeagueName, tasksWord } from './leapCopy';
import { LeapProgress } from './LeapProgress';
import { LeapChestLanes } from './LeapChestLanes';
import { LeapStage, LeapStageBody, LeapStageButton, type LeapStageProps } from './LeapStage';

export type LandedChoice = 'open' | 'plus' | 'later';

function useLandedStage(
  view: LeapView,
  busy: boolean,
  onChoice: (choice: LandedChoice) => void,
  error?: string,
): LeapStageProps {
  const next = nextLeagueName(view);
  const { earned, required, promotes } = leagueProgress(view);
  const count = tasksWord(view.week.hops);
  return {
    leagues: view.leagues.map((league) => league.label),
    from: view.league,
    to: promotes ? view.league + 1 : view.league,
    eyebrow: 'Weekly Leap',
    showImmediately: true,
    title: promotes ? 'You’re moving up!' : next ? 'Weekly gift earned!' : 'Top gift earned!',
    body: promotes
      ? `${count} done. Next week you’re in ${next}!`
      : next
        ? `${earned} of ${required} weeks toward ${next}.`
        : `${count} done. You earned the best gift in the pond!`,
    frogLine: 'Open it, open it!',
    celebrate: true,
    panel: (
      <div inert={busy} aria-busy={busy}>
        <LeapChestLanes view={view} onPlus={() => onChoice('plus')} />
      </div>
    ),
    actions: (
      <>
        {error && <p role="alert" className="text-sm font-semibold text-[color:var(--leap-ink)]">{error}</p>}
        <LeapStageButton disabled={busy} onClick={() => !busy && onChoice('open')}>
          {busy ? 'Opening…' : view.isPremium && view.week.chest.plusRewards.length && !view.week.chest.claimed ? 'Open both gifts' : 'Open your gift'}
        </LeapStageButton>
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
  open,
  onChoice,
}: {
  view: LeapView;
  open: boolean;
  onChoice: (choice: LandedChoice) => Promise<void> | void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const choose = (choice: LandedChoice) => {
    if (busy) return;
    setError('');
    if (choice !== 'open') {
      void onChoice(choice);
      return;
    }
    setBusy(true);
    void Promise.resolve(onChoice(choice))
      .catch(() => setError('Couldn’t open your gift. Try again.'))
      .finally(() => setBusy(false));
  };
  const stage = useLandedStage(view, busy, choose, error);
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
      progressView={view}
      frogLine={view.week.hops > from ? 'Look how far we jumped!' : 'Our week so far!'}
      celebrate={false}
      showImmediately
      panel={<>
        <LeapProgress view={view} from={from} />
        <LeapChestLanes view={view} compactOffer plusOnly
          onPlus={() => useUIStore.getState().setPremiumModalOpen(true, 'leap_leagues', leapFocus(view))} />
      </>}
      actions={<LeapStageButton onClick={onClose}>Back to tasks</LeapStageButton>}
    />
  );
}
