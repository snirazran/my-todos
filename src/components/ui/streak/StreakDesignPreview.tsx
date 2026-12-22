'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CATALOG } from '@/lib/skins/catalog';
import { addDaysToKey, localDayKey } from '@/hooks/useLoginStreak';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { SheetEnteredContext } from '@/lib/sheetEntered';
import type {
  CheckInResult,
  LoginStreakView,
  StreakRescue,
} from '@/lib/streak/types';
import { StreakFlow } from './StreakFlow';
import { RescueStage, type RescueMode } from './StreakRescueSheet';

const STATES = [
  'day1',
  'reveal',
  'week',
  'covered',
  'kept',
  'promise',
  'home',
  'home-goal',
  'repeat',
  'missed',
  'missed-multi',
  'confirm',
  'later',
  'saved',
  'fresh',
] as const;
type PreviewState = (typeof STATES)[number];

const TIERS: LoginStreakView['goalTiers'] = [
  { days: 2, rewards: [{ type: 'FLIES', amountMode: 'fixed', amount: 3 }], repeatIndex: 0, payoutPercent: 100 },
  { days: 5, rewards: [{ type: 'FLIES', amountMode: 'fixed', amount: 8 }, { type: 'BOX', itemId: 'gift_box_1', amount: 1 }], repeatIndex: 0, payoutPercent: 100 },
  { days: 7, rewards: [{ type: 'FLIES', amountMode: 'fixed', amount: 12 }, { type: 'BOX', itemId: 'gift_box_1', amount: 1 }, { type: 'SHIELD', amount: 1 }], repeatIndex: 0, payoutPercent: 100 },
  { days: 14, rewards: [{ type: 'FLIES', amountMode: 'fixed', amount: 20 }, { type: 'BOX', itemId: 'gift_box_rare', amount: 1 }, { type: 'SHIELD', amount: 1 }], repeatIndex: 0, payoutPercent: 100 },
];

function mockView(patch: Partial<LoginStreakView>): LoginStreakView {
  return {
    count: 12,
    longestStreak: 20,
    lastDayKey: localDayKey(),
    checkedInToday: true,
    alive: true,
    shields: 1,
    shieldCap: 3,
    shieldedDayKeys: [],
    protectedDayKeys: [],
    goal: null,
    nextTierDays: 2,
    goalTiers: TIERS,
    ...patch,
  };
}

function mockGoal(days: number, progress: number, count: number) {
  return {
    days,
    startCount: count - progress,
    startDayKey: addDaysToKey(localDayKey(), -progress),
    progress,
    stepCount: days + 1,
    stepsFilled: progress + 1,
    payoutPercent: 100,
  };
}

function mockCelebration(
  view: LoginStreakView,
  patch: Partial<CheckInResult> = {},
): CheckInResult {
  return {
    active: true,
    extended: true,
    previousCount: Math.max(0, view.count - 1),
    view,
    shieldConsumedDays: [],
    goalEvent: null,
    rescue: null,
    shieldOffer: null,
    brokeFrom: 0,
    ...patch,
  };
}

function mockRescue(multi: boolean): StreakRescue {
  const today = localDayKey();
  return {
    id: 'preview',
    previousCount: 12,
    taskStreaks: multi
      ? [
          { taskId: 'a', text: 'Read 10 pages', count: 9, fliesPerTask: 2 },
          { taskId: 'b', text: 'Stretch', count: 4 },
        ]
      : [],
    missedDayKey: addDaysToKey(today, -1),
    offeredDayKey: today,
    adsRequired: 1,
    adsWatched: 0,
    adEligible: true,
    priceFlies: 60,
    goal: multi
      ? null
      : { days: 7, startCount: 9, startDayKey: addDaysToKey(today, -4) },
  };
}

export function StreakDesignPreview() {
  const [state, setState] = useState<PreviewState>('day1');
  const [run, setRun] = useState(0);
  const split = useMediaQuery('(min-width: 768px)');
  const rewardCatalog = useMemo(
    () => Object.fromEntries(CATALOG.map((item) => [item.id, item])),
    [],
  );

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('s');
    if (requested && (STATES as readonly string[]).includes(requested)) {
      setState(requested as PreviewState);
    }
  }, []);

  const replay = () => setRun((value) => value + 1);
  const noop = () => {};

  let body: React.ReactNode;
  if (!['missed', 'missed-multi', 'confirm', 'later', 'saved', 'fresh'].includes(state)) {
    const today = localDayKey();
    const views: Partial<Record<PreviewState, LoginStreakView>> = {
      day1: mockView({ count: 1, longestStreak: 1, shields: 0 }),
      reveal: mockView({ goal: mockGoal(7, 4, 12) }),
      week: mockView({ count: 3, longestStreak: 20 }),
      covered: mockView({
        goal: mockGoal(7, 4, 12),
        shieldedDayKeys: [addDaysToKey(today, -1)],
      }),
      kept: mockView({ count: 12, nextTierDays: 14 }),
      promise: mockView({ count: 1, longestStreak: 1, shields: 0 }),
      home: mockView({ count: 3, longestStreak: 20 }),
      'home-goal': mockView({ goal: mockGoal(7, 4, 12) }),
      repeat: mockView({
        goalTiers: TIERS.map((tier) =>
          tier.days === 7 ? { ...tier, repeatIndex: 1, payoutPercent: 85, itemsWithheld: true } : tier,
        ),
        nextTierDays: 7,
      }),
    };
    const view = views[state] ?? mockView({});
    const entry =
      state === 'promise' || state === 'repeat'
        ? 'commit'
        : state.startsWith('home')
          ? 'home'
          : 'reveal';
    const celebration =
      entry === 'reveal'
        ? mockCelebration(view, {
            shieldConsumedDays: state === 'covered' ? [addDaysToKey(today, -1)] : [],
            goalEvent:
              state === 'kept'
                ? {
                    days: 7,
                    rewardSummary: {
                      fliesGranted: 12,
                      flyBalanceBefore: 0,
                      flyBalanceAfter: 12,
                      grantedItemIds: ['gift_box_1'],
                      grantedBackgroundIds: [],
                      shieldsGranted: 1,
                      doubleClaimId: 'preview',
                    },
                    payoutPercent: 100,
                    itemsWithheld: false,
                    nextTierDays: 14,
                  }
                : null,
          })
        : null;
    body = (
      <StreakFlow
        key={`${state}-${run}`}
        entry={entry}
        celebration={celebration}
        view={view}
        indices={{}}
        rewardCatalog={rewardCatalog}
        isPremium={false}
        split={split}
        offerCommitment={!view.goal}
        commitReturnsHome={state === 'home'}
        onClose={replay}
        preview
      />
    );
  } else {
    const multi = state === 'missed-multi';
    const mode: RescueMode =
      state === 'missed' || multi ? 'offer' : (state as RescueMode);
    const offer = mockRescue(multi);
    body = (
      <RescueStage
        key={`${state}-${run}`}
        offer={offer}
        mode={mode}
        split={split}
        indices={{}}
        savedView={
          mode === 'saved'
            ? mockView({
                count: 12,
                shields: 0,
                lastDayKey: offer.missedDayKey,
                protectedDayKeys: [offer.missedDayKey],
                goal: mockGoal(7, 3, 12),
              })
            : null
        }
        canGetPad
        saveKind="ad"
        canPayFlies
        canAfford
        shortfall={0}
        adsWatched={0}
        busy={false}
        paying={false}
        error={null}
        onSaveAd={noop}
        onSaveFlies={noop}
        onAskNew={noop}
        onKeep={noop}
        onStartNew={noop}
        onLater={noop}
        onGotIt={noop}
        onContinue={replay}
        onGetPad={noop}
        onFresh={noop}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col bg-black/70 md:items-center md:justify-center md:p-6">
      <div className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden md:max-h-[40rem] md:w-[min(100%,54rem)] md:flex-none md:rounded-[32px]">
        <SheetEnteredContext.Provider value>{body}</SheetEnteredContext.Provider>
      </div>
      <nav className="absolute bottom-0 left-0 z-[10000] hidden max-w-full gap-1 overflow-x-auto bg-black/70 p-1 md:flex">
        {STATES.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => {
              setState(name);
              replay();
            }}
            className={`rounded px-2 py-1 text-xs font-bold ${name === state ? 'bg-white text-black' : 'text-white'}`}
          >
            {name}
          </button>
        ))}
      </nav>
    </div>
  );
}
