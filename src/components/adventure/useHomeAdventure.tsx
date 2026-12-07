'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import useSWR, { mutate } from 'swr';
import type { FrogHandle, WardrobeSlot } from '@/components/ui/frog';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { markFlyEarn } from '@/lib/flyEarn';
import { INVENTORY_KEY, INVENTORY_SUMMARY_KEY } from '@/hooks/useInventory';
import { answerAdventureTalk, refreshAdventure, useAdventure } from '@/hooks/useAdventure';
import type { AdventureTalk as TalkData } from '@/lib/adventure/adventure';
import type { StoryChoice } from '@/lib/adventure/story';
import {
  holdAutoPopups,
  releaseAutoPopups,
  whenScreenIsFree,
} from '@/lib/popupGate';
import type { RoomMetrics } from '@/lib/room/geometry';
import { AdventureDepartPopup } from './AdventureDepartPopup';
import { TalkBubble } from './TalkBubble';
import { AdventureTalk } from './AdventureTalk';
import { FrogEnergyDeck } from './FrogEnergyDeck';
import { JourneyScene, warmTrainJourney, type JourneyMode } from './JourneyScene';

const DEPART_HOLD = 'adventure-depart';
const DEPART_DELAY_MS = 1200;
const DEPART_TO_POPUP_MS = 2700;
const DEPART_LINE_DELAY_MS = 700;
const ARRIVE_DELAY_MS = 1400;

const DEPART_LINES = ['All aboard! See you soon.', 'Choo choo! Saving you a window seat.'];

const RETURN_LINES = [
  "I'm back! The train had the comfiest seats.",
  'Home again. I waved at every cloud on the way.',
];

const STORY_LINES = [
  "I'm back! I've got a story for you.",
  'Home again. Wait till you hear this.',
  "I'm back, and I brought you something.",
];

type TalkSnapshot = { talk: TalkData; tickets: number; tripDay: string | null };

const pick = (lines: string[]) => lines[Math.floor(Math.random() * lines.length)];

function storyLine(day: string | null) {
  let sum = 0;
  for (let i = 0; i < (day?.length ?? 0); i += 1) sum += day!.charCodeAt(i);
  return STORY_LINES[sum % STORY_LINES.length];
}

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

  const [mode, setMode] = useState<JourneyMode | null>(null);
  const [carriage, setCarriage] = useState(false);
  const [journeyShown, setJourneyShown] = useState(false);
  const [popupOpen, setPopupOpen] = useState(false);
  const [speechCue, setSpeechCue] = useState<{ text: string; at: number } | null>(null);
  const [talkOpen, setTalkOpen] = useState<TalkSnapshot | null>(null);
  const popupShownRef = useRef(false);
  const statusRef = useRef(status);
  statusRef.current = status;

  const away = enabled && phase === 'away';
  const returning = enabled && phase === 'returning';
  const awaitingDeparture = away && !!status && !status.startSeen;

  useEffect(() => {
    if (away || returning) warmTrainJourney();
  }, [away, returning]);

  useEffect(() => {
    if (!enabled) {
      setMode(null);
      return;
    }
    if (away && status?.startSeen && mode === null) setMode('ride');
    if (!away && !returning && mode !== null && mode !== 'arrive') setMode(null);
  }, [enabled, away, returning, status?.startSeen, mode]);

  useEffect(() => {
    if (!awaitingDeparture || popupOpen) return;
    popupShownRef.current = false;
    holdAutoPopups(DEPART_HOLD);
    let popupTimer = 0;
    const cancel = whenScreenIsFree(
      () => {
        popupShownRef.current = true;
        setMode('depart');
        popupTimer = window.setTimeout(() => setPopupOpen(true), DEPART_TO_POPUP_MS);
      },
      { ownHold: DEPART_HOLD, initialDelayMs: DEPART_DELAY_MS },
    );
    return () => {
      cancel();
      window.clearTimeout(popupTimer);
      if (!popupShownRef.current) releaseAutoPopups(DEPART_HOLD, 0);
    };
  }, [awaitingDeparture, popupOpen]);

  useEffect(() => () => releaseAutoPopups(DEPART_HOLD, 0), []);

  useEffect(() => {
    if (!returning || !active || mode === 'arrive') return;
    if (mode === null) {
      setMode('ride');
      return;
    }
    const timer = window.setTimeout(() => setMode('arrive'), ARRIVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [returning, active, mode]);

  const go = useCallback(() => {
    setPopupOpen(false);
    markStartSeen();
    releaseAutoPopups(DEPART_HOLD);
    markFlyEarn();
    void mutate(INVENTORY_SUMMARY_KEY);
    void mutate(INVENTORY_KEY);
    window.setTimeout(() => {
      setSpeechCue({ text: pick(DEPART_LINES), at: Date.now() });
    }, DEPART_LINE_DELAY_MS);
  }, [markStartSeen]);

  const arrived = useCallback(() => {
    setMode(null);
    setCarriage(false);
    markReturnSeen();
    frogRef.current?.fireEmote('hop');
    if (!statusRef.current?.talk) setSpeechCue({ text: pick(RETURN_LINES), at: Date.now() });
  }, [markReturnSeen, frogRef]);

  const talkWaiting =
    enabled && !!status?.talk && status.returnSeen && phase !== 'away' && mode === null;

  const openTalk = useCallback(() => {
    const current = statusRef.current;
    if (!current?.talk) return;
    setTalkOpen({ talk: current.talk, tickets: current.tickets, tripDay: current.tripDay });
  }, []);

  const answerTalk = useCallback((choice: StoryChoice) => {
    void answerAdventureTalk(choice.id).catch(() => refreshAdventure());
  }, []);

  const closeTalk = useCallback(() => setTalkOpen(null), []);

  const who = frogName ?? 'Your frog';
  const talkBubble =
    talkWaiting && !talkOpen ? (
      <TalkBubble
        text={storyLine(status?.tripDay ?? null)}
        label={`${who} has something to share. Hear the story`}
        onOpen={openTalk}
      />
    ) : null;

  const scene =
    enabled && mode !== null ? (
      <JourneyScene
        metrics={room}
        mode={mode}
        active={active}
        onCarriageChange={setCarriage}
        onArrived={arrived}
        onShown={() => setJourneyShown(true)}
        className="pointer-events-none absolute inset-x-0 top-0 -z-10"
        style={{ height: room.sheetTop + 40 }}
      />
    ) : null;

  const deck = (
    <FrogEnergyDeck
      status={status}
      phase={phase}
      now={now}
      onTalk={talkWaiting ? openTalk : undefined}
    />
  );

  const popup = (
    <AnimatePresence>
      {popupOpen && status && (
        <AdventureDepartPopup
          key="adventure-depart"
          frogName={frogName}
          reward={status.reward}
          tripLeftMs={Math.max(0, (status.endsAt ?? now) - Date.now())}
          indices={indices}
          onGo={go}
        />
      )}
      {talkOpen && (
        <AdventureTalk
          key="adventure-talk"
          frogName={frogName}
          talk={talkOpen.talk}
          tripDay={talkOpen.tripDay}
          tickets={talkOpen.tickets}
          indices={indices}
          onAnswer={answerTalk}
          onClose={closeTalk}
        />
      )}
    </AnimatePresence>
  );

  const opensOnTrain = enabled && ((away && !!status?.startSeen) || returning);
  const heroReady = !enabled || (!!status && (!opensOnTrain || journeyShown));

  return {
    scene,
    deck,
    popup,
    talkBubble,
    speechCue,
    carriageVisible: enabled && carriage,
    opensOnTrain,
    heroReady,
  };
}
