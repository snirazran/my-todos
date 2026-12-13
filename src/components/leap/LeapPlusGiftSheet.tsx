'use client';

import { Check } from 'lucide-react';
import type { BonusRewards, LeapView } from '@/lib/leap/types';
import { leagueName, leagueTitle, weekEndDay } from './leapCopy';
import { PlusLockTag } from '@/components/ui/PlusLock';
import { LeapPlusButton } from './LeapPlusButton';
import { LeapPrizeTile } from './LeapPrizeTile';
import { LeapStage, LeapStageBody, type LeapStageProps } from './LeapStage';
import type { LeapPlusPitchKind } from './leapPlusPitch';

function topTwo(rewards: BonusRewards) {
  return [
    ...rewards.filter((reward) => reward.type !== 'FLIES'),
    ...rewards.filter((reward) => reward.type === 'FLIES'),
  ].slice(0, 2);
}

function LeapPlusHero({ view, kind }: { view: LeapView; kind: LeapPlusPitchKind }) {
  const opened = kind === 'opened';
  const plus = topTwo(view.week.chest.plusRewards);
  return (
    <div className="flex flex-col items-center text-center">
      <PlusLockTag label="Plus gift" className="h-7 pr-3 text-[11.5px]" />
      <span className="relative mt-6 flex items-end justify-center gap-3">
        <span aria-hidden className="absolute inset-x-[-12%] bottom-[-10%] top-[20%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(251,200,80,0.32),rgba(251,200,80,0))]" />
        {plus.map((reward, index) => (
          <span key={index} className="leap-pond-bob relative" style={{ animationDelay: `${index * 0.6}s` }}>
            <LeapPrizeTile reward={reward} view={view} size="xl" offset={index + 2} lane="plus" />
          </span>
        ))}
      </span>
      <span className="mt-3.5 text-[13px] font-bold leading-tight text-[color:var(--leap-ink-muted)]">
        {opened ? `Waits for you until ${weekEndDay(view.week.weekKey)}` : 'Every week you hit your goal'}
      </span>
      <span className="mt-4 flex w-full items-center justify-center gap-1.5 border-t border-[color:var(--leap-divider)] pt-3 text-[12px] font-bold text-[color:var(--leap-ink-muted)] opacity-80">
        {opened ? (
          <>
            <Check className="h-3.5 w-3.5 text-primary" strokeWidth={3.5} aria-hidden />
            Your free gift is opened
          </>
        ) : (
          'Your free gift: hit your goal'
        )}
      </span>
    </div>
  );
}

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
    title: opened ? 'This Leap has a Plus gift too!' : `New gifts in ${leagueTitle(leagueName(view))}`,
    body: opened
      ? 'Plus members open it on every Leap.'
      : 'Hit your goal to win yours. Plus members get the Plus gift too.',
    frogLine: opened ? 'Another one?!' : 'Ooh, shiny!',
    celebrate: false,
    panel: <LeapPlusHero view={view} kind={kind} />,
    actions: (
      <>
        <LeapPlusButton
          title={opened ? 'Open it with Plus' : 'Get both gifts with Plus'}
          subtitle="Two gifts for every Leap you land"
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
