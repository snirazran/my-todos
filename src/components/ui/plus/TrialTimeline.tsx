'use client';

import { useEffect, useState } from 'react';
import { Bell, Crown, LockOpen } from 'lucide-react';
import type { useNotificationStatus } from '@/hooks/useNotificationStatus';
import { hapticSelect } from '@/lib/haptics';
import { trialDates, type TrialPeriod } from '@/lib/plus/trialDates';
import styles from './UpgradeOffer.module.css';

const day = (date: Date) => date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

export function TrialTimeline({ trial, price, notifications }: {
  trial: TrialPeriod;
  price: string;
  notifications: ReturnType<typeof useNotificationStatus>;
}) {
  const [start] = useState(() => new Date());
  const [asked, setAsked] = useState(false);
  const { end, reminder, hasReminder } = trialDates(trial, start);
  const { isEnabled, canEnable, permission, loading, enableOrConfigure } = notifications;
  const canAsk = canEnable && permission !== 'unknown';
  const reminds = hasReminder && (isEnabled || canAsk);
  const rung = asked && isEnabled;

  useEffect(() => {
    if (rung) hapticSelect();
  }, [rung]);

  return (
    <ol aria-live="polite" className={styles.timeline}>
      <li>
        <span aria-hidden><LockOpen size={15} strokeWidth={2.75} /></span>
        <b>Today</b>
        <em>Free</em>
      </li>
      {reminds && (
        <li data-reminder data-rung={rung || undefined}>
          <span aria-hidden><Bell size={15} strokeWidth={2.75} fill="currentColor" /></span>
          <b>{day(reminder)}</b>
          {isEnabled ? 'We’ll remind you' : (
            <button type="button" disabled={loading} onClick={() => { setAsked(true); void enableOrConfigure(); }}>
              Remind me
            </button>
          )}
        </li>
      )}
      <li>
        <span aria-hidden><Crown size={15} strokeWidth={2.75} fill="currentColor" /></span>
        <b>{day(end)}</b>
        {price}
      </li>
    </ol>
  );
}
