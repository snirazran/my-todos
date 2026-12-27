'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, useReducedMotion } from 'framer-motion';
import useSWR from 'swr';
import type { FrogHandle, WardrobeSlot } from '@/components/ui/frog';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { markFliesFlown } from '@/lib/flyEarn';
import { mutateInventoryCaches, patchInventoryFlies } from '@/hooks/useInventory';
import { GiftBoxOpening } from '@/components/ui/deferredSheets';
import { answerAdventureTalk, refreshAdventure, useAdventure } from '@/hooks/useAdventure';
import { ticketSlots } from '@/lib/adventure/adventure';
import { findStoryEpisode, type StoryChoice } from '@/lib/adventure/story';
import { useScreenBusy, whenScreenIsFree } from '@/lib/popupGate';
import { hapticSelect, hapticSuccess } from '@/lib/haptics';
import type { RoomMetrics } from '@/lib/room/geometry';
import { captureHomeFrame, type HomeFrame } from './homeFrame';
import { TalkBubble } from './TalkBubble';
import { deferred } from '@/lib/deferred';
import { usePushGreeting } from '@/lib/notifications/pushGreeting';
import { FrogEnergyDeck } from './FrogEnergyDeck';
import { JourneyScene, warmTrainJourney, type JourneyMode } from './JourneyScene';
import { playStoryOpen, playTrainDepart, playTrainReturn } from '@/lib/catchSounds';

const AdventureTalk = deferred(() => import('./AdventureTalk').then((m) => m.AdventureTalk));

const ARRIVE_DELAY_MS = 1400;
const GIFT_COVER_MS = 400;

type TalkSnapshot = { episode: string; card: number; startedAt: number | null; home: HomeFrame | null };

export function useHomeAdventure({
  enabled,
  room,
  active,
  indices,
  frogRef,
}: {
  enabled: boolean;
  room: RoomMetrics;
  active: boolean;
  indices?: Partial<Record<WardrobeSlot, number>>;
  frogRef: React.RefObject<FrogHandle | null>;
}) {
  const { status, phase, now, markStartSeen, markReturnSeen } = useAdventure(enabled);
  const { data: profile } = useSWR<{ frogName?: string | null }>(
    enabled ? '/api/user' : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const rawName = profile?.frogName?.trim();
  const frogName = rawName && rawName.length <= 14 ? rawName : null;

  const [transition, setTransition] = useState<{ trip: number; mode: JourneyMode } | null>(null);
  const [carriage, setCarriage] = useState(false);
  const [shownTrip, setShownTrip] = useState<number | null>(null);
  const reduceMotion = useReducedMotion();
  const [departure, setDeparture] = useState<number | null>(null);
  const lastHint = useRef<string | null>(null);
  const lastDeparture = useRef<number | null>(null);
  const lastReturn = useRef<number | null>(null);
  const [speechCue, setSpeechCue] = useState<{ text: string; at: number } | null>(null);
  const [talkOpen, setTalkOpen] = useState<TalkSnapshot | null>(null);
  const [openingGift, setOpeningGift] = useState<string | null>(null);
  const screenBusy = useScreenBusy();
  const statusRef = useRef(status);
  React.useLayoutEffect(() => { statusRef.current = status; }, [status]);

  const away = enabled && phase === 'away';
  const returning = enabled && phase === 'returning';
  const startedAt = status?.startedAt ?? null;
  const energy = status?.energy;
  const day = status?.day;
  const episode = findStoryEpisode(status?.talk?.episode ?? status?.episode);
  const ready = active && !screenBusy;
  const leaving = away && !status?.startSeen;
  const journeyShown = startedAt !== null && shownTrip === startedAt;
  const mode = !away && !returning ? null
    : transition?.trip === startedAt ? transition.mode
    : leaving ? null : 'ride';

  useEffect(() => {
    if (away || returning || (phase === 'charging' && energy === 2)) warmTrainJourney();
  }, [away, returning, phase, energy]);

  // The server starts the clock. Only the visual handoff waits for the
  // foreground, and it never claims the screen or holds up another sheet.
  useEffect(() => {
    if (!leaving || !ready || startedAt === null) return;
    let frame = 0;
    const depart = () => {
      const current = statusRef.current;
      if (!current || current.startedAt !== startedAt || (current.endsAt ?? 0) <= Date.now()) return;
      markStartSeen();
      if (lastDeparture.current === startedAt) return;
      lastDeparture.current = startedAt;
      setDeparture(startedAt);
      setTransition({ trip: startedAt, mode: reduceMotion ? 'ride' : 'depart' });
      if (!reduceMotion) frogRef.current?.fireEmote('hop');
      hapticSuccess();
      playTrainDepart();
    };
    const cancel = whenScreenIsFree(() => {
      const main = document.getElementById('main-scroll');
      if (!main || main.scrollTop <= 0) return depart();
      if (reduceMotion) {
        main.scrollTop = 0;
        return depart();
      }
      // Finish framing the room before the train animation starts, even
      // when the third task was far down the list.
      const from = main.scrollTop;
      const start = performance.now();
      const scrollHome = (now: number) => {
        const progress = Math.min(1, Math.max(0, (now - start) / 340));
        main.scrollTop = from * (1 - progress) ** 3;
        if (progress < 1) frame = requestAnimationFrame(scrollHome);
        else depart();
      };
      frame = requestAnimationFrame(scrollHome);
    }, { initialDelayMs: 0 });
    return () => {
      cancel();
      cancelAnimationFrame(frame);
    };
  }, [leaving, ready, startedAt, reduceMotion, frogRef, markStartSeen]);

  useEffect(() => {
    if (departure === null || !away || departure !== startedAt) return;
    const sendoff = window.setTimeout(() => {
      setSpeechCue({
        text: "You did it! I'll bring you back a story!",
        at: Date.now(),
      });
    }, reduceMotion ? 100 : 1050);
    const clear = window.setTimeout(() => setDeparture(null), 6000);
    return () => {
      window.clearTimeout(sendoff);
      window.clearTimeout(clear);
    };
  }, [departure, away, startedAt, reduceMotion]);

  useEffect(() => {
    if (!ready || !day || status?.talk) return;
    const boarding = phase === 'charging' && energy === 2;
    const riding = away && !leaving && !departure && episode;
    if (!boarding && !riding) return;
    const key = boarding ? day : String(startedAt);
    if (lastHint.current === key) return;
    const line = boarding
      ? (Number(day.slice(-2)) % 2 ? "One more! I can almost hear the whistle." : "Think I'll get a window seat?")
      : episode?.hint;
    if (!line) return;
    const timer = window.setTimeout(() => {
      if (document.hidden) return;
      lastHint.current = key;
      setSpeechCue({ text: line, at: Date.now() });
    }, boarding ? 4200 : 18000);
    return () => window.clearTimeout(timer);
  }, [ready, day, phase, energy, away, leaving, departure, episode, startedAt, status?.talk]);

  const arrived = useCallback(() => {
    if (!returning || startedAt === null || statusRef.current?.startedAt !== startedAt) return;
    markReturnSeen();
    setTransition(null);
    setDeparture(null);
    setCarriage(false);
    if (lastReturn.current === startedAt) return;
    lastReturn.current = startedAt;
    playTrainReturn();
    if (!reduceMotion) frogRef.current?.fireEmote('jump');
  }, [returning, startedAt, markReturnSeen, reduceMotion, frogRef]);

  useEffect(() => {
    if (!returning || !ready || startedAt === null) return;
    if (reduceMotion || lastReturn.current === startedAt) {
      const frame = requestAnimationFrame(arrived);
      return () => cancelAnimationFrame(frame);
    }
    // A missing train file must not strand a finished trip.
    const timer = mode === 'arrive'
      ? window.setTimeout(arrived, 3500)
      : window.setTimeout(() => setTransition({ trip: startedAt, mode: 'arrive' }), ARRIVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [returning, ready, mode, reduceMotion, startedAt, arrived]);

  const talkWaiting =
    enabled && !!status?.talk && status.returnSeen && phase !== 'away' && mode === null;

  const openTalk = useCallback(() => {
    const current = statusRef.current;
    if (!current?.talk) return;
    playStoryOpen();
    setTalkOpen({ episode: current.talk.episode, card: current.card, startedAt: current.startedAt, home: captureHomeFrame() });
  }, []);

  const arrival = usePushGreeting(s => s.arrival);
  useEffect(() => {
    if (arrival?.type !== 'adventure_back' || !ready || !talkWaiting || talkOpen) return;
    const current = statusRef.current;
    if (!current?.talk || current.startedAt !== arrival.trip || current.talk.episode !== arrival.episode ||
        Date.now() - arrival.at > 60_000) return;
    usePushGreeting.setState({ arrival: null });
    setTalkOpen({ episode: current.talk.episode, card: current.card, startedAt: current.startedAt, home: captureHomeFrame() });
  }, [arrival, ready, talkWaiting, talkOpen, startedAt, status?.talk]);

  const giftArrival = arrival?.type === 'gift_waiting' ? arrival.gift : undefined;
  useEffect(() => {
    if (!giftArrival || !ready) return;
    usePushGreeting.setState({ arrival: null });
    setOpeningGift(giftArrival);
  }, [giftArrival, ready]);

  const answerTalk = useCallback(async (choice: StoryChoice) => {
    if (!talkOpen) return null;
    try {
      const payout = await answerAdventureTalk(choice.id, talkOpen.startedAt);
      if (payout) {
        if (payout.flies > 0) markFliesFlown(payout.flies);
        patchInventoryFlies(payout.balance);
        mutateInventoryCaches();
      }
      return payout;
    } catch (error) {
      refreshAdventure();
      throw error;
    }
  }, [talkOpen]);

  const closeTalk = useCallback((giftId?: string) => {
    if (!giftId) {
      setTalkOpen(null);
      return;
    }
    setOpeningGift(giftId);
    window.setTimeout(() => setTalkOpen(null), GIFT_COVER_MS);
  }, []);

  const closeGift = useCallback(() => {
    setOpeningGift(null);
    mutateInventoryCaches();
  }, []);

  const tapFrog = useCallback(() => {
    hapticSelect();
    openTalk();
  }, [openTalk]);

  const talkBubble =
    talkWaiting && !talkOpen ? (
      <TalkBubble
        text={episode?.teaser ?? "Guess what happened!"}
        tickets={ticketSlots(status.card)}
        label={`Open the conversation with ${frogName ?? 'your frog'}`}
        onOpen={openTalk}
      />
    ) : null;

  const scene =
    enabled && mode !== null ? (
      <JourneyScene
        key={startedAt}
        metrics={room}
        mode={mode}
        active={active}
        onCarriageChange={setCarriage}
        onArrived={arrived}
        onShown={() => setShownTrip(startedAt)}
        className="pointer-events-none absolute inset-x-0 top-0 -z-10"
        style={{ height: room.sheetTop + 40 }}
      />
    ) : null;

  const deck = (
    <FrogEnergyDeck
      status={status}
      phase={phase}
      frogName={frogName}
      now={now}
      covered={!active || !!talkOpen || !!openingGift}
      onTalk={talkWaiting ? openTalk : undefined}
    />
  );

  const popup = (
    <>
    <AnimatePresence>
      {talkOpen && (
        <AdventureTalk
          key="adventure-talk"
          frogName={frogName}
          episodeId={talkOpen.episode}
          card={talkOpen.card}
          home={talkOpen.home}
          indices={indices}
          onAnswer={answerTalk}
          onClose={closeTalk}
        />
      )}
    </AnimatePresence>
    {openingGift && <GiftBoxOpening giftBoxId={openingGift} onClose={closeGift} />}
    </>
  );

  const opensOnTrain = enabled && ((away && !!status?.startSeen) || returning);
  const heroReady = !enabled || (!!status && (!opensOnTrain || journeyShown));

  return {
    scene,
    deck,
    popup,
    talkBubble,
    settledIn: ready && away && !leaving && departure === null,
    onFrogTap: talkWaiting && !talkOpen ? tapFrog : undefined,
    speechCue,
    carriageVisible: mode !== null && journeyShown && carriage,
    opensOnTrain,
    heroReady,
  };
}
