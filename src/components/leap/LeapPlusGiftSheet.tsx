'use client';

import type { LeapView } from '@/lib/leap/types';
import { leagueName, tasksWord, weekEndDay } from './leapCopy';
import { LeapChestLanes } from './LeapChestLanes';
import { LeapPlusButton } from './LeapPlusButton';
import { LeapStage, LeapStageBody, type LeapStageProps } from './LeapStage';
import type { LeapPlusPitchKind } from './leapPlusPitch';

function usePlusGiftStage(
  view: LeapView,
  kind: LeapPlusPitchKind,
  onClose: (unlock: boolean) => void,
): LeapStageProps {
  const opened = kind === 'opened';
  return {
    leagues: view.leagues.map((league) => league.label),
    from: view.league,
    to: view.league,
    eyebrow: 'Weekly Leap',
    title: opened ? 'One more gift with Plus' : `Gifts in ${leagueName(view)}`,
    body: opened
      ? `You finished ${tasksWord(view.week.hops)}. Join Plus by ${weekEndDay(view.week.weekKey)} to collect your extra gift.`
      : `Finish ${tasksWord(view.week.leap.target)} this week. Plus unlocks both gifts at the same goal.`,
    frogLine: opened ? 'We did it!' : 'Two gifts, one goal!',
    celebrate: false,
    panel: <LeapChestLanes view={view} />,
    actions: (
      <>
        <LeapPlusButton
          title="Explore Plus"
          subtitle="Hit your goal, get both gifts"
          onClick={() => onClose(true)}
          className="mt-0"
        />
        <button
          type="button"
          onClick={() => onClose(false)}
          className="h-11 w-full touch-manipulation rounded-2xl text-[15px] font-black text-[color:var(--leap-ink-muted)] transition-transform duration-150 ease-out active:scale-[0.97]"
        >
          Not now
        </button>
      </>
    ),
  };
}

export function LeapPlusGiftContent({
  view,
  kind,
  active,
  quiet = false,
  wide = false,
}: {
  view: LeapView;
  kind: LeapPlusPitchKind;
  active: boolean;
  quiet?: boolean;
  wide?: boolean;
}) {
  const stage = usePlusGiftStage(view, kind, () => {});
  return <LeapStageBody {...stage} active={active} quiet={quiet} wide={wide} />;
}

export function LeapPlusGiftSheet({
  view,
  kind,
  open,
  onClose,
}: {
  view: LeapView;
  kind: LeapPlusPitchKind;
  open: boolean;
  onClose: (unlock: boolean) => void;
}) {
  const stage = usePlusGiftStage(view, kind, onClose);
  return <LeapStage {...stage} open={open} onClose={() => onClose(false)} label={stage.title} />;
}
