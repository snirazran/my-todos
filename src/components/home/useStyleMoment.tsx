'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TalkBubble } from '@/components/adventure/TalkBubble';
import { Icon } from '@/components/ui/Icon';
import type { FrogHandle } from '@/components/ui/frog';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { useScreenBusy } from '@/lib/popupGate';
import {
  lastShuffleUse,
  openStyleShuffle,
  useShuffleInterval,
  useStyleShuffleStore,
} from '@/lib/skins/styleShuffleClient';

const NUDGE_KEY = 'frogress.shuffleNudge';
const DAY_MS = 24 * 60 * 60 * 1000;
const NUDGE_EVERY_MS = 2 * DAY_MS;
const QUIET_AFTER_USE_MS = 3 * DAY_MS;
const NUDGE_LIMIT = 4;
const NUDGE_MIN_PIECES = 3;
const NUDGE_DELAY_MS = 9000;
const NUDGE_SHOW_MS = 12000;
const NUDGE_LEAVE_MS = 180;
const AUTO_LINE_DELAY_MS = 900;
const AUTO_LINE_TTL_MS = 60_000;

const NUDGE_LINES = [
  'Same outfit again? Let’s mix it up!',
  'My closet’s full of ideas. Dress me up?',
  'Close your eyes and pick me something!',
];

type NudgeRecord = { at: number; count: number };

function readNudge(): NudgeRecord {
  try {
    const raw = JSON.parse(window.localStorage.getItem(NUDGE_KEY) ?? 'null') as Partial<NudgeRecord> | null;
    return { at: Number(raw?.at) || 0, count: Number(raw?.count) || 0 };
  } catch {
    return { at: 0, count: 0 };
  }
}

function nextNudge(): NudgeRecord | null {
  const now = Date.now();
  const used = lastShuffleUse();
  if (now - used < QUIET_AFTER_USE_MS) return null;
  const { at, count } = readNudge();
  const ignored = at > used ? count : 0;
  if (ignored >= NUDGE_LIMIT || now - at < NUDGE_EVERY_MS) return null;
  return { at: now, count: ignored + 1 };
}

export function useStyleMoment({
  enabled,
  frogRef,
}: {
  enabled: boolean;
  frogRef: React.RefObject<FrogHandle | null>;
}) {
  const { eligible, loaded, ownedCount, value: interval } = useShuffleInterval();
  const autoSwapAt = useStyleShuffleStore((state) => state.autoSwapAt);
  const screenBusy = useScreenBusy();
  const ready = enabled && !screenBusy;
  const [line, setLine] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [speechCue, setSpeechCue] = useState<{ text: string; at: number } | null>(null);
  const shownRef = useRef(false);

  const canNudge =
    ready && loaded && eligible && interval === 'disabled' && ownedCount >= NUDGE_MIN_PIECES;

  useEffect(() => {
    if (!canNudge || shownRef.current) return;
    const timer = window.setTimeout(() => {
      if (document.hidden) return;
      const record = nextNudge();
      if (!record) return;
      shownRef.current = true;
      try {
        window.localStorage.setItem(NUDGE_KEY, JSON.stringify(record));
      } catch {}
      setLeaving(false);
      setLine(NUDGE_LINES[(record.count - 1) % NUDGE_LINES.length]);
      trackAnalyticsEvent('style_shuffle_nudge_shown', { count: record.count });
    }, NUDGE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [canNudge]);

  useEffect(() => {
    if (!line) return;
    const leave = window.setTimeout(() => setLeaving(true), NUDGE_SHOW_MS);
    const clear = window.setTimeout(() => setLine(null), NUDGE_SHOW_MS + NUDGE_LEAVE_MS);
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(clear);
    };
  }, [line]);

  useEffect(() => {
    if (!ready) setLine(null);
  }, [ready]);

  useEffect(() => {
    if (!autoSwapAt || !ready) return;
    const timer = window.setTimeout(() => {
      useStyleShuffleStore.setState({ autoSwapAt: 0 });
      if (Date.now() - autoSwapAt > AUTO_LINE_TTL_MS) return;
      setSpeechCue({
        text: interval === '1h' ? 'Quick change! How do I look?' : 'New day, new look! What do you think?',
        at: Date.now(),
      });
      frogRef.current?.fireEmote('celebrate');
    }, AUTO_LINE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [autoSwapAt, ready, interval, frogRef]);

  const open = useCallback(() => {
    setLine(null);
    openStyleShuffle('frog', { spin: true });
  }, []);

  const bubble = line ? (
    <TalkBubble
      text={line}
      label="Shuffle your frog’s outfit"
      onOpen={open}
      leaving={leaving}
      action={
        <>
          <Icon name="shuffle" className="-my-1 h-5 w-5" />
          Surprise me
        </>
      }
    />
  ) : null;

  return { bubble, speechCue };
}
