'use client';

import React, { useEffect, useState } from 'react';
import useSWR from 'swr';
import { FrogAsk, type AskOption } from './FrogAsk';
import type { FrogHandle } from '@/components/ui/frog';
import { useIntros } from '@/hooks/useIntros';
import { useNotificationStatus } from '@/hooks/useNotificationStatus';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { playWhistle, primeWhistle } from '@/lib/catchSounds';
import type { Pace } from '@/lib/notifications/policy';
import { frogIsQuiet, paces, type PublicPreferences } from '@/lib/notifications/preferences';
import { greet, usePushGreeting } from '@/lib/notifications/pushGreeting';
import { markFreshTasks } from '@/lib/taskEntrance';
import { getZonedYMD } from '@/lib/utils';

const PREFERENCES = '/api/notifications/preferences';
const WATER = 'Drink a glass of water';
const WHISTLE_MS = 1500;

const PACE_REPLIES: Record<Pace, string> = {
  daily: 'Same as always, then.\nI’ll sharpen my pencil.',
  weekly: 'Once a week.\nI’ll save up my best one.',
  news: 'Big news only.\nI’ll try to have some.',
  off: 'Quiet it is.\nYou know where I sit.',
};

async function readPreferences(url: string): Promise<PublicPreferences> {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Request failed');
  return response.json();
}

async function savePreference(key: string, value: unknown) {
  const response = await fetch(PREFERENCES, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, value }),
  });
  if (!response.ok) throw new Error('Request failed');
}

export function useFrogAsk({ enabled, riding, frogRef, tasks, refresh }: {
  enabled: boolean;
  riding: boolean;
  frogRef: React.RefObject<FrogHandle | null>;
  tasks: { text: string }[];
  refresh: () => unknown;
}) {
  const ask = usePushGreeting(state => state.ask);
  const [busy, setBusy] = useState(false);
  const { seenIntros, markIntroSeen } = useIntros(enabled);
  const { permission, isEnabled, requestEnable } = useNotificationStatus();
  const boarding = enabled && riding && seenIntros !== undefined && !seenIntros.trainNotes;
  const { data: preferences } = useSWR(boarding && isEnabled ? PREFERENCES : null, readPreferences, {
    revalidateOnFocus: false,
  });
  const canAsk = boarding && (permission === 'prompt' || (isEnabled && !!preferences && frogIsQuiet(preferences)));

  useEffect(() => {
    if (!ask) return;
    if (ask.kind === 'whistle') primeWhistle();
    const timer = window.setTimeout(() => {
      if (usePushGreeting.getState().ask === ask) usePushGreeting.setState({ ask: null });
    }, 5 * 60_000);
    return () => window.clearTimeout(timer);
  }, [ask]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch {
      greet('Hmm. That didn’t stick.\nTry once more?', 'sweat');
    } finally {
      setBusy(false);
    }
  };
  const finish = () => usePushGreeting.setState({ ask: null });

  let bubble: React.ReactNode = null;
  if (enabled && ask) {
    const options: Record<typeof ask.kind, AskOption[]> = {
      whistle: [{ label: 'Let’s hear it', onPick: () => {
        finish();
        playWhistle();
        frogRef.current?.fireEmote('hop');
        window.setTimeout(() => greet('*takes a bow*\nMostly air, like I said.', 'loveShy'), WHISTLE_MS);
      } }],
      water: [
        { label: 'Add to today', onPick: () => void run(async () => {
          if (!tasks.some(task => task.text === WATER)) {
            const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
            const response = await fetch('/api/tasks?view=board', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text: WATER, days: [], dates: [getZonedYMD(new Date(), timezone)], repeat: 'this-week', timezone }),
            });
            const result = await response.json();
            if (!result.ok) throw new Error('Task was not added');
            markFreshTasks(result.ids);
            window.dispatchEvent(new Event('board-refresh'));
            await refresh();
          }
          finish();
          greet('It’s on our list.\nI’ll hold the glass. Both hands.', 'hop');
        }) },
        { label: 'Not now', quiet: true, onPick: () => {
          finish();
          greet('Then we just sit.\nI’m good at that.', 'love');
        } },
      ],
      pace: (Object.keys(paces) as Pace[]).map(pace => ({
        label: paces[pace].label, quiet: true, onPick: () => void run(async () => {
          await savePreference('pace', pace);
          finish();
          greet(PACE_REPLIES[pace], 'love');
        }),
      })),
    };
    bubble = <FrogAsk key={ask.at} text={ask.text} options={options[ask.kind]} busy={busy} />;
  } else if (canAsk) {
    const answer = (yes: boolean) => run(async () => {
      let granted = false;
      if (yes) {
        const status = permission === 'prompt' ? await requestEnable() : 'granted';
        if (permission === 'prompt') trackAnalyticsEvent('notification_permission_result', { status, outcome: 'prompted' });
        granted = status === 'granted';
        if (granted && frogIsQuiet(preferences ?? await readPreferences(PREFERENCES))) await savePreference('frogNotes', true);
      }
      markIntroSeen('trainNotes');
      greet(granted ? 'Deal. I’ll write\nfrom the window seat.' : 'No problem.\nI’ll tell you in person.', 'love');
    });
    bubble = (
      <FrogAsk
        key="train"
        text="Want me to write when I’m back?"
        hint="A note or two a day, at most. You can change it in Settings."
        busy={busy}
        options={[
          { label: 'Yes, write', onPick: () => void answer(true) },
          { label: 'No need', quiet: true, onPick: () => void answer(false) },
        ]}
      />
    );
  }
  return bubble;
}
