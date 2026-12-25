'use client';

import { useEffect, useState } from 'react';
import { Bell, Crown, LockOpen } from 'lucide-react';
import type { useNotificationStatus } from '@/hooks/useNotificationStatus';
import { hapticSelect } from '@/lib/haptics';
import { TRIAL_REMINDER_LEAD_MS, trialDates, type TrialPeriod } from '@/lib/plus/trialDates';
import styles from './UpgradeOffer.module.css';

const LEAD_DAYS = Math.round(TRIAL_REMINDER_LEAD_MS / 86_400_000);
const day = (date: Date) => date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

export function TrialTimeline({ trial, price, intro, notifications }: {
  trial: TrialPeriod;
  price: string;
  intro?: boolean;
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
        <p><b>Today</b>All of Plus is yours</p>
        <strong>Free</strong>
      </li>
      {reminds && (
        <li data-reminder data-rung={rung || undefined}>
          <span aria-hidden><Bell size={15} strokeWidth={2.75} fill="currentColor" /></span>
          <p><b>{day(reminder)}</b>{isEnabled ? 'We’ll remind you. Cancel then for free.' : `${LEAD_DAYS} days before you pay`}</p>
          {!isEnabled && (
            <button type="button" disabled={loading} onClick={() => { setAsked(true); void enableOrConfigure(); }}>
              Remind me
            </button>
          )}
        </li>
      )}
      <li>
        <span aria-hidden><Crown size={15} strokeWidth={2.75} fill="currentColor" /></span>
        <p><b>{day(end)}</b>{reminds ? 'Your plan starts' : 'Cancel a day before for free'}</p>
        <strong>{intro ? 'Intro price' : price}</strong>
      </li>
    </ol>
  );
}
