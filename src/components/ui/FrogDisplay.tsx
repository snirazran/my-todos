'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import Frog, { type FrogHandle, type WardrobeSlot } from '@/components/ui/frog';
import Fly from '@/components/ui/fly';
import { FrogSpeechBubble } from './FrogSpeechBubble';
import { PremiumFrogAura } from './PremiumFrogAura';
import { useInventory } from '@/hooks/useInventory';
import { useLoginStreak } from '@/hooks/useLoginStreak';
import { useIntros } from '@/hooks/useIntros';
import useSWR from 'swr';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import {
  FLIES_RESCALED_LINE,
  backgroundsRefundLine,
  type FrogSpeechContext,
} from '@/lib/frogSpeech';
import { useFrogodoroStore } from '@/lib/frogodoroStore';
import {
  takePushGreeting,
  usePushGreeting,
} from '@/lib/notifications/pushGreeting';
import { cn } from '@/lib/utils';
import { prefetchQuests } from './QuestsPanel';
import { useLeapView } from '@/components/leap/useLeapView';
import {
  leagueName,
  leagueTitle,
  leapCompeting,
  leapLeft,
  leapRepeating,
  nextLeagueName,
} from '@/components/leap/leapCopy';

import { FrogBellyDeck } from './FrogBellyDeck';
import type { RoomMetrics } from '@/lib/room/geometry';

type Props = {
  frogRef: React.RefObject<FrogHandle | null>;
  frogBoxRef?: React.RefObject<HTMLDivElement | null>;
  mouthOpen?: boolean;
  mouthOffset?: { x?: number; y?: number };
  indices?: Partial<Record<WardrobeSlot, number>>;
  openWardrobe: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
  flyBalance?: number;
  rate?: number;
  done?: number;
  total?: number;
  isCatching?: boolean;
  animateBalance?: boolean;
  animateHunger?: boolean;
  hunger?: number;
  maxHunger?: number;
  isGuest?: boolean;
  questClaimableCount?: number;
  questActiveCount?: number;
  deferInventorySummary?: boolean;
  paused?: boolean;
  showActionButtons?: boolean;
  showSpeechBubble?: boolean;
  // Renders the bubble with exactly this text (demo/guest contexts) instead of
  // the fact-driven speech engine.
  fixedSpeech?: string | null;
  onBellyPress?: () => void;
  hideDeck?: boolean;
  room?: RoomMetrics | null;
  roomLit?: boolean;
  speechCue?: { text: string; at: number } | null;
  speechOverride?: React.ReactNode;
  onFrogDressed?: () => void;
};

export function FrogDisplay({
  frogRef,
  frogBoxRef,
  mouthOpen = false,
  mouthOffset,
  indices,
  openWardrobe,
  onOpenChange,
  className = '',
  flyBalance,
  rate,
  done,
  total,
  isCatching,
  animateBalance = true,
  animateHunger = true,
  hunger,
  maxHunger,
  isGuest,
  questClaimableCount = 0,
  questActiveCount = 0,
  deferInventorySummary = false,
  paused = false,
  showActionButtons = true,
  showSpeechBubble = true,
  fixedSpeech = null,
  onBellyPress,
  hideDeck = false,
  room = null,
  roomLit = false,
  speechCue = null,
  speechOverride = null,
  onFrogDressed,
}: Props) {
  const router = useRouter();
  const { unseenCount, unseenContainerCount } = useInventory(
    !isGuest && (!deferInventorySummary || openWardrobe),
    true,
  );
  const [clickedAt, setClickedAt] = React.useState(0);
  const timerLive = useFrogodoroStore((s) => s.timerActive && s.isRunning);

  const tapAreaRef = React.useRef<HTMLDivElement | null>(null);
  const hoverRafRef = React.useRef(0);
  const hoverPointRef = React.useRef({ x: -1, y: -1 });

  const trackHover = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.pointerType !== 'mouse' || hoverRafRef.current) return;
      const { clientX, clientY } = event;
      const last = hoverPointRef.current;
      if (Math.abs(clientX - last.x) < 4 && Math.abs(clientY - last.y) < 4) {
        return;
      }
      hoverRafRef.current = requestAnimationFrame(() => {
        hoverRafRef.current = 0;
        hoverPointRef.current = { x: clientX, y: clientY };
        const el = tapAreaRef.current;
        if (!el) return;
        el.style.cursor =
          frogRef.current?.hitTest(clientX, clientY) === false
            ? 'default'
            : 'pointer';
      });
    },
    [frogRef],
  );

  React.useEffect(
    () => () => {
      if (hoverRafRef.current) cancelAnimationFrame(hoverRafRef.current);
    },
    [],
  );

  const speechEnabled = showSpeechBubble && !isGuest;
  const { view: streakView } = useLoginStreak(speechEnabled);
  const { data: profile } = useSWR<{
    name?: string | null;
    frogName?: string | null;
  }>(speechEnabled ? '/api/user' : null, bootstrapFetcher, {
    revalidateOnFocus: false,
  });
  const { data: leapView } = useLeapView(speechEnabled);

  const speechFacts = React.useMemo<FrogSpeechContext>(() => {
    const rawName = profile?.name?.trim();
    const firstName = rawName?.split(/\s+/)[0];
    const frogName = profile?.frogName?.trim();
    return {
      hungerPercent:
        typeof hunger === 'number' &&
        typeof maxHunger === 'number' &&
        maxHunger > 0
          ? Math.max(0, Math.min(100, (hunger / maxHunger) * 100))
          : null,
      streak: streakView?.count ?? 0,
      name:
        firstName && firstName.length <= 12 && !/^anonymous$/i.test(firstName)
          ? firstName
          : null,
      frogName: frogName && frogName.length <= 12 ? frogName : null,
      ...(leapView?.enabled && leapRepeating(leapView)
        ? {
            leapLeft:
              leapCompeting(leapView) && !leapView.week.leap.reached ? leapLeft(leapView) : 0,
            leapNext: nextLeagueName(leapView),
            leapLeague: leagueTitle(leagueName(leapView)),
            leapWeekStart: leapView.week.todayKey === leapView.week.weekKey,
          }
        : {}),
    };
  }, [profile, streakView, hunger, maxHunger, leapView]);

  const pendingGreeting = usePushGreeting((s) => s.greeting);
  const [cue, setCue] = React.useState<{ text: string; at: number } | null>(
    null,
  );

  React.useEffect(() => {
    if (!pendingGreeting || !speechEnabled || fixedSpeech) return;
    const greeting = takePushGreeting();
    if (!greeting) return;
    setCue({ text: greeting.text, at: greeting.at });
    frogRef.current?.fireEmote(greeting.emote);
  }, [pendingGreeting, speechEnabled, fixedSpeech, frogRef]);

  const { seenIntros, backgroundRefundFlies, markIntroSeen } = useIntros(speechEnabled);
  const fliesRescalePending = seenIntros?.fliesRescale === false;
  const backgroundsRefundPending =
    seenIntros?.backgroundsRefund === false && backgroundRefundFlies > 0;
  const introLineShownRef = React.useRef(false);
  const markIntroSeenRef = React.useRef(markIntroSeen);
  markIntroSeenRef.current = markIntroSeen;

  React.useEffect(() => {
    if (!speechCue || !speechEnabled || fixedSpeech) return;
    setCue(speechCue);
  }, [speechCue, speechEnabled, fixedSpeech]);

  React.useEffect(() => {
    if (!fliesRescalePending || !speechEnabled || fixedSpeech) return;
    introLineShownRef.current = true;
    setCue({ text: FLIES_RESCALED_LINE, at: Date.now() });
    markIntroSeenRef.current('fliesRescale');
  }, [fliesRescalePending, speechEnabled, fixedSpeech]);

  React.useEffect(() => {
    if (!backgroundsRefundPending || fliesRescalePending || !speechEnabled || fixedSpeech) return;
    if (introLineShownRef.current) return;
    introLineShownRef.current = true;
    setCue({ text: backgroundsRefundLine(backgroundRefundFlies), at: Date.now() });
    markIntroSeenRef.current('backgroundsRefund');
  }, [backgroundsRefundPending, fliesRescalePending, backgroundRefundFlies, speechEnabled, fixedSpeech]);

  const frogSize = room
    ? { width: room.frogWidth, height: room.frogHeight, visualOffsetY: 0 }
    : null;

  const tapArea = (
    <div
      ref={tapAreaRef}
      data-fly-hero-frog
      data-room-frog={room && !roomLit ? '' : undefined}
      className="pointer-events-auto [&_*]:pointer-events-none"
      onPointerMove={trackHover}
      onPointerLeave={() => {
        hoverPointRef.current = { x: -1, y: -1 };
        if (tapAreaRef.current) tapAreaRef.current.style.cursor = '';
      }}
      onClick={(e) => {
        if (frogRef.current?.hitTest(e.clientX, e.clientY) === false) return;
        setClickedAt(Date.now());
      }}
    >
      <Frog
        ref={frogRef}
        mouthOpen={!!mouthOpen}
        mouthOffset={mouthOffset}
        indices={indices}
        paused={paused}
        ignoreIdlePause={timerLive}
        stage
        fidget
        onDressed={onFrogDressed}
        {...frogSize}
      />
    </div>
  );

  const bubbleClassName = room ? '!top-0' : '!top-[150px]';
  const bubble = speechOverride ? (
    speechOverride
  ) : fixedSpeech ? (
    <FrogSpeechBubble
      rate={0}
      done={0}
      total={0}
      fixedMessage={fixedSpeech}
      className={bubbleClassName}
    />
  ) : (
    showSpeechBubble &&
    typeof rate === 'number' &&
    typeof done === 'number' &&
    typeof total === 'number' && (
      <FrogSpeechBubble
        rate={rate}
        done={done}
        total={total}
        readyQuests={questClaimableCount}
        isCatching={isCatching}
        clickedAt={clickedAt}
        facts={speechFacts}
        cue={cue}
        className={bubbleClassName}
      />
    )
  );

  if (room) {
    return (
      <div
        data-fly-hero
        className={cn(className, 'relative w-full')}
        style={{ height: room.sheetTop }}
      >
        <div
          ref={frogBoxRef}
          className="pointer-events-none absolute z-50"
          style={{
            top: room.frogTop,
            left: `calc(50% - ${room.frogWidth / 2}px)`,
          }}
        >
          {tapArea}
          {!isGuest && <PremiumFrogAura />}
          <div
            className="absolute inset-x-0 h-0"
            style={{ top: room.bubbleTop }}
          >
            {bubble}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-fly-hero
      className={cn(
        className,
        'relative flex flex-col items-center md:-translate-y-6',
        hideDeck ? 'mb-0' : 'mb-2 md:mb-2',
      )}
    >
      <div
        ref={frogBoxRef}
        className={cn(
          'relative z-50 transition-transform duration-500 origin-top scale-100 pointer-events-none -translate-y-9 md:scale-100 md:translate-y-3',
          hideDeck ? '-mb-12 md:-mb-6' : '-mb-6 md:mb-6',
        )}
      >
        {tapArea}

        {!isGuest && <PremiumFrogAura />}

        {bubble}
      </div>

      {!hideDeck && (
        <FrogBellyDeck
          hunger={hunger}
          maxHunger={maxHunger}
          animateHunger={animateHunger}
          onPress={onBellyPress}
          className="-mt-6"
        />
      )}
    </div>
  );
}
