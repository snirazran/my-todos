'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { playPop, playSuccess } from '@/lib/catchSounds';
import { hapticCelebrate, hapticSelect } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { artForDay } from '@/lib/widget/art';
import { requestWidgetPin } from '@/lib/widget/bridge';
import { useWidgetPinStore } from '@/lib/widget/pinStore';
import {
  recordPromptShown,
  recordWidgetAdded,
  type WidgetMoment,
} from '@/lib/widget/prompt';
import { todayKey } from '@/lib/widget/sync';
import {
  PromiseStage,
  STAGE_PRIMARY,
  STAGE_QUIET,
  StageCopy,
  StageSwap,
  stageFrogSize,
} from './streak/PromiseCard';
import { StageOverlay } from './streak/StageOverlay';
import type { FrogIndices } from './streak/StreakFlow';
import {
  HomeScreenMock,
  type HomeScreenScene,
  type WidgetTaskPreview,
} from './widget/HomeScreenMock';

type Platform = 'ios' | 'android';
type Phase = 'offer' | 'steps' | 'added';

const STEP_MS = 3400;
const PIN_POLL_MS = 1200;
const PIN_WATCH_MS = 60_000;

const STEPS: Record<Platform, { scene: HomeScreenScene; title: string; sub: string }[]> = {
  ios: [
    { scene: 'hold', title: 'Hold an empty spot', sub: 'On your home screen, until the apps wiggle.' },
    { scene: 'menu', title: 'Tap Edit, then Add Widget', sub: 'On an older iPhone, tap the + instead.' },
    { scene: 'search', title: 'Search for Frogress', sub: 'Then tap it.' },
    { scene: 'place', title: 'Tap Add Widget', sub: 'Pick the size you like first.' },
  ],
  android: [
    { scene: 'hold', title: 'Hold an empty spot', sub: 'On your home screen, until a menu opens.' },
    { scene: 'menu', title: 'Tap Widgets', sub: 'It may sit at the bottom of the screen.' },
    { scene: 'search', title: 'Search for Frogress', sub: 'Then tap it.' },
    { scene: 'place', title: 'Drag it to your home screen', sub: 'Drop it anywhere you like.' },
  ],
};

function offerTitle(moment: WidgetMoment, promiseDays: number | null) {
  switch (moment) {
    case 'promise':
      return promiseDays
        ? `Keep your ${promiseDays}-day promise in sight`
        : 'Keep your goals in sight';
    case 'firstWin':
      return 'Catch the next one from your home screen';
    case 'dayDone':
      return 'All done. Keep tomorrow in sight';
    case 'streakSaved':
      return 'Never lose sight of a day';
    default:
      return 'Your goals, on your home screen';
  }
}

function WidgetPromptStage({
  moment,
  promiseDays,
  tasks,
  indices,
  platform,
  onClose,
}: {
  moment: WidgetMoment;
  promiseDays: number | null;
  tasks: WidgetTaskPreview[];
  indices: FrogIndices;
  platform: Platform;
  onClose: () => void;
}) {
  const frogRef = useRef<FrogHandle>(null);
  const split = useMediaQuery('(min-width: 768px)');
  const shortScreen = useMediaQuery('(max-height: 760px)');
  const frogSize = stageFrogSize(split, shortScreen);
  const pinState = useWidgetPinStore((s) => s.pinState);
  const refreshPinState = useWidgetPinStore((s) => s.refreshPinState);
  const [phase, setPhase] = useState<Phase>(pinState === 'pinned' ? 'added' : 'offer');
  const [step, setStep] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [busy, setBusy] = useState(false);
  const [watching, setWatching] = useState(false);
  const [notYet, setNotYet] = useState(false);
  const steps = STEPS[platform];

  useEffect(() => {
    if (pinState !== 'pinned' || phase === 'added') return;
    recordWidgetAdded();
    setWatching(false);
    setPhase('added');
    hapticCelebrate();
    playSuccess();
    frogRef.current?.fireEmote('tada');
  }, [pinState, phase]);

  useEffect(() => {
    if (!watching) return;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - startedAt > PIN_WATCH_MS) {
        setWatching(false);
        return;
      }
      void refreshPinState();
    }, PIN_POLL_MS);
    return () => window.clearInterval(timer);
  }, [watching, refreshPinState]);

  useEffect(() => {
    if (phase !== 'steps' || !autoPlay) return;
    const timer = window.setTimeout(
      () => setStep((current) => (current + 1) % steps.length),
      STEP_MS,
    );
    return () => window.clearTimeout(timer);
  }, [phase, autoPlay, step, steps.length]);

  const showSteps = () => {
    setStep(0);
    setAutoPlay(true);
    setPhase('steps');
    setWatching(true);
  };

  const add = async () => {
    if (platform === 'ios') {
      showSteps();
      return;
    }
    setBusy(true);
    const requested = await requestWidgetPin();
    setBusy(false);
    if (requested) setWatching(true);
    else showSteps();
  };

  const confirm = async () => {
    setNotYet(false);
    setBusy(true);
    const state = await refreshPinState();
    setBusy(false);
    if (state === 'pinned') return;
    if (state === 'unsupported') {
      recordWidgetAdded();
      onClose();
      return;
    }
    setNotYet(true);
  };

  const onCatch = useCallback(() => {
    frogRef.current?.fireEmote('hop', { soft: true });
  }, []);

  const current = steps[step];
  const copy =
    phase === 'added' ? (
      <StageCopy title="It’s on your home screen." sub="Tap a fly there and the goal is done." />
    ) : phase === 'steps' ? (
      <>
        <StageCopy
          title={current.title}
          sub={
            notYet ? (
              <span role="alert" className="font-bold text-[#a3341f] dark:text-[#ffb4a3]">
                It isn’t there yet. Go to your home screen and follow the steps.
              </span>
            ) : (
              current.sub
            )
          }
        />
        <div className="mt-2 flex justify-center">
          {steps.map((entry, index) => (
            <button
              key={entry.scene}
              type="button"
              aria-label={`Step ${index + 1}: ${entry.title}`}
              aria-current={index === step ? 'step' : undefined}
              onClick={() => {
                setAutoPlay(false);
                setNotYet(false);
                setStep(index);
                hapticSelect();
                playPop(index);
              }}
              className="grid size-12 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1f3d1c]"
            >
              <span
                className={cn(
                  'grid size-9 place-items-center rounded-full text-[16px] font-black tabular-nums transition-colors duration-200',
                  index === step
                    ? 'bg-[#447d3f] text-white shadow-[0_3px_0_0_#2c511a]'
                    : 'bg-[#fffaf0] text-[#2c511a] shadow-[0_3px_0_0_#e6d6ae]',
                )}
              >
                {index + 1}
              </span>
            </button>
          ))}
        </div>
      </>
    ) : (
      <StageCopy
        title={offerTitle(moment, promiseDays)}
        sub="Tap a fly and the goal is done, without opening the app."
      />
    );

  const primary =
    phase === 'added'
      ? { label: 'Great', onClick: onClose }
      : phase === 'steps'
        ? { label: 'I added it', onClick: () => void confirm() }
        : {
            label: busy ? 'Adding…' : platform === 'ios' ? 'Show me how to add it' : 'Add to my home screen',
            onClick: () => void add(),
          };

  return (
    <PromiseStage
      split={split}
      frogWidth={frogSize.width}
      frogHeight={frogSize.height}
      frog={
        <Frog
          ref={frogRef}
          width={frogSize.width}
          height={frogSize.height}
          indices={indices}
          arrive="rise"
        />
      }
      board={
        <HomeScreenMock
          scene={phase === 'added' ? 'added' : phase === 'steps' ? current.scene : 'demo'}
          platform={platform}
          art={artForDay(todayKey())}
          tasks={tasks}
          onCatch={onCatch}
          className="h-[20.375rem] [@media(max-height:700px)]:h-[18.625rem]"
        />
      }
      copy={
        <StageSwap
          id={phase}
          className="min-h-[8.5rem] short-screen:min-h-[7.75rem]"
        >
          {copy}
        </StageSwap>
      }
      actions={
        <div className="flex flex-col gap-1.5">
          <button type="button" onClick={primary.onClick} disabled={busy} className={STAGE_PRIMARY}>
            {primary.label}
          </button>
          <div className="flex min-h-11 flex-col items-center justify-center">
            {phase !== 'added' && (
              <button type="button" onClick={onClose} className={STAGE_QUIET}>
                Not now
              </button>
            )}
          </div>
        </div>
      }
    />
  );
}

export function WidgetPromptSheet({
  open,
  onOpenChange,
  moment = 'menu',
  promiseDays = null,
  tasks,
  frogIndices,
  platform = Capacitor.getPlatform() === 'android' ? 'android' : 'ios',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  moment?: WidgetMoment;
  promiseDays?: number | null;
  tasks: WidgetTaskPreview[];
  frogIndices?: FrogIndices;
  platform?: Platform;
}) {
  const wardrobe = useWardrobeIndices(open && !frogIndices);
  const close = () => onOpenChange(false);

  useEffect(() => {
    if (open && moment !== 'menu') recordPromptShown();
  }, [open, moment]);

  return (
    <StageOverlay
      open={open}
      label="Add the Frogress widget"
      closeLabel="Not now"
      onClose={close}
    >
      <WidgetPromptStage
        moment={moment}
        promiseDays={promiseDays}
        tasks={tasks}
        indices={frogIndices ?? wardrobe.indices}
        platform={platform}
        onClose={close}
      />
    </StageOverlay>
  );
}
