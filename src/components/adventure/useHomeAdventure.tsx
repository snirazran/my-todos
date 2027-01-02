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
import { hapticSelect } from '@/lib/haptics';
import type { RoomMetrics } from '@/lib/room/geometry';
import { cn } from '@/lib/utils';
import { captureHomeFrame, type HomeFrame } from './homeFrame';
import { TalkBubble } from './TalkBubble';
import { deferred } from '@/lib/deferred';
import { usePushGreeting } from '@/lib/notifications/pushGreeting';
import { FrogEnergyDeck } from './FrogEnergyDeck';
import { JourneyScene, warmTrainJourney } from './JourneyScene';
import { SteamWipe } from './SteamWipe';
import { warmSendoffArt } from './sendoffArt';
import { playStoryOpen, playTrainReturn } from '@/lib/catchSounds';

const TrainSendoff = deferred(() => import('./TrainSendoff').then((m) => m.TrainSendoff), { priority: 2 });
const AdventureTalk = deferred(() => import('./AdventureTalk').then((m) => m.AdventureTalk));

const SENDOFF_DELAY_MS = 700;
const ARRIVE_DELAY_MS = 1400;
const GIFT_COVER_MS = 400;

type SendoffSnapshot = { trip: number; flies: number; balance: number; endsAt: number; home: HomeFrame | null };
type TalkSnapshot = { episode: string; card: number; startedAt: number | null; home: HomeFrame | null };

export function useHomeAdventure({
  enabled,
  room,
  active,
  indices,
  frogRef,
  flyBalance,
}: {
  enabled: boolean;
  room: RoomMetrics;
  active: boolean;
  indices?: Partial<Record<WardrobeSlot, number>>;
  frogRef: React.RefObject<FrogHandle | null>;
  flyBalance: number;
}) {
  const { status, phase, now, sendOff, markReturnSeen } = useAdventure(enabled);
  const { data: profile } = useSWR<{ frogName?: string | null }>(
    enabled ? '/api/user' : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const rawName = profile?.frogName?.trim();
  const frogName = rawName && rawName.length <= 14 ? rawName : null;

  const [sendoff, setSendoff] = useState<SendoffSnapshot | null>(null);
  const [platformGone, setPlatformGone] = useState(false);
  const [homecoming, setHomecoming] = useState<number | null>(null);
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
  const balanceRef = useRef(flyBalance);
  React.useLayoutEffect(() => {
    statusRef.current = status;
    balanceRef.current = flyBalance;
  }, [status, flyBalance]);

  const away = enabled && phase === 'away';
  const returning = enabled && phase === 'returning';
  const startedAt = status?.startedAt ?? null;
  const energy = status?.energy;
  const day = status?.day;
  const episode = findStoryEpisode(status?.talk?.episode ?? status?.episode);
  const ready = active && !screenBusy;
  const leaving = away && !status?.startSeen;
  const journeyShown = startedAt !== null && shownTrip === startedAt;
  const riding = (away && !leaving) || returning;
  const veiled = !!sendoff && !platformGone;

  useEffect(() => {
    if (away || returning || (phase === 'charging' && energy === 2)) {
      warmTrainJourney();
      warmSendoffArt();
    }
  }, [away, returning, phase, energy]);

  // The server starts the clock. Only the visual handoff waits for the
  // foreground, and it never claims the screen or holds up another sheet.
  useEffect(() => {
    if (!leaving || !ready || startedAt === null || lastDeparture.current === startedAt) return;
    return whenScreenIsFree(() => {
      const current = statusRef.current;
      if (!current || current.startedAt !== startedAt || (current.endsAt ?? 0) <= Date.now()) return;
      lastDeparture.current = startedAt;
      setPlatformGone(false);
      setSendoff({
        trip: startedAt,
        flies: current.sendoff,
        balance: balanceRef.current,
        endsAt: current.endsAt ?? 0,
        home: captureHomeFrame(),
      });
    }, { initialDelayMs: SENDOFF_DELAY_MS });
  }, [leaving, ready, startedAt]);

  const board = useCallback(() => {
    const flies = sendoff?.flies ?? 0;
    if (flies > 0) markFliesFlown(flies);
    const main = document.getElementById('main-scroll');
    if (main) main.scrollTop = 0;
    sendOff().then((payout) => {
      if (!payout) return;
      patchInventoryFlies(payout.balance);
      mutateInventoryCaches();
    }, refreshAdventure);
  }, [sendoff, sendOff]);

  const sentOff = useCallback(() => {
    setDeparture(sendoff?.trip ?? null);
    setSendoff(null);
  }, [sendoff]);

  useEffect(() => {
    if (departure === null || !away || departure !== startedAt) return;
    const sendoff = window.setTimeout(() => {
      setSpeechCue({
        text: "Window seat! I'll bring you a story!",
        at: Date.now(),
      });
    }, 250);
    const clear = window.setTimeout(() => setDeparture(null), 6000);
    return () => {
      window.clearTimeout(sendoff);
      window.clearTimeout(clear);
    };
  }, [departure, away, startedAt]);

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
    setDeparture(null);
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
    const timer = window.setTimeout(() => setHomecoming(startedAt), ARRIVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [returning, ready, reduceMotion, startedAt, arrived]);

  const talkWaiting =
    enabled && !!status?.talk && status.returnSeen && phase !== 'away' && !riding;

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
    riding ? (
      <JourneyScene
        key={startedAt}
        metrics={room}
        active={active}
        onShown={() => setShownTrip(startedAt)}
        className={cn('pointer-events-none absolute inset-x-0 top-0 -z-10', veiled && 'invisible')}
        style={{ height: room.sheetTop + 40 }}
      />
    ) : null;

  const steam =
    homecoming !== null ? (
      <SteamWipe
        key={`steam-${homecoming}`}
        className="absolute inset-x-0 top-0 z-[45] [mask-image:linear-gradient(#000_calc(100%-26px),transparent)]"
        style={{ height: room.sheetTop + 10 }}
        onCovered={arrived}
        onDone={() => setHomecoming(null)}
      />
    ) : null;

  const deck = (
    <FrogEnergyDeck
      status={status}
      phase={leaving ? 'charging' : phase}
      frogName={frogName}
      now={now}
      covered={!active || !!sendoff || !!talkOpen || !!openingGift}
      onTalk={talkWaiting ? openTalk : undefined}
    />
  );

  const popup = (
    <>
    {sendoff && (
      <TrainSendoff
        key={sendoff.trip}
        frogName={frogName}
        trip={sendoff.trip}
        flies={sendoff.flies}
        balance={sendoff.balance}
        endsAt={sendoff.endsAt}
        home={sendoff.home}
        indices={indices}
        onBoard={board}
        onCovered={() => setPlatformGone(true)}
        onDone={sentOff}
      />
    )}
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
    steam,
    deck,
    popup,
    talkBubble,
    settledIn: ready && away && !leaving && !sendoff && departure === null,
    onFrogTap: talkWaiting && !talkOpen ? tapFrog : undefined,
    speechCue,
    carriageVisible: riding && journeyShown && !veiled,
    opensOnTrain,
    heroReady,
  };
}
