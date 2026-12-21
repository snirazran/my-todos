'use client';

import { useState } from 'react';
import { Check, Pin, RefreshCw } from 'lucide-react';
import useSWR from 'swr';
import { useUIStore } from '@/lib/uiStore';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { usePlan } from './useReport';
import styles from './Patterns.module.css';

type Note = {
  locked?: boolean;
  limited?: boolean;
  tooEarly?: boolean;
  failed?: boolean;
  headline?: string;
  takeaway?: string;
  findings?: Array<{ label: string; detail: string }>;
  focus?: string;
};

type WeekProps = { uid: string; start: string };

export function PinPlan({ uid, start, text }: WeekProps & { text: string }) {
  const { plan, save, failed } = usePlan(uid, start);
  const pinned = text === plan;
  return <>
    <button type="button" className={styles.pin} aria-pressed={pinned} onClick={() => {
      save(pinned ? '' : text);
      trackAnalyticsEvent('patterns_action', { action: pinned ? 'unpin' : 'pin' });
    }}>
      {pinned ? <Check size={17} /> : <Pin size={16} />}
      {pinned ? 'Pinned to Today · Unpin' : plan ? 'Replace my weekly pin' : 'Pin to Today this week'}
    </button>
    {failed && <p role="alert">Couldn’t save this pin on your device.</p>}
  </>;
}

export function useWeeklyCoach({ uid, start, timezone }: WeekProps & { timezone: string }) {
  const url = '/api/insights/weekly?timezone=' + encodeURIComponent(timezone);
  const [requesting, setRequesting] = useState(false);
  const [refreshError, setRefreshError] = useState('');
  async function load(method: 'GET' | 'POST', refresh = false): Promise<Note> {
    const res = await fetch(url + (method === 'GET' ? '&cached=1' : refresh ? '&refresh=1' : ''), { method });
    if (!res.ok) throw new Error('Coach unavailable');
    return res.json();
  }
  const { data, isLoading, error, mutate } = useSWR<Note>(
    ['weekly-coach', uid, start, timezone], () => load('GET'),
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );
  async function ask(refresh = false) {
    if (requesting) return;
    trackAnalyticsEvent('patterns_action', { action: 'coach' });
    setRequesting(true);
    setRefreshError('');
    try {
      await mutate(async previous => {
        const updated: Note = await load('POST', refresh).catch(() => ({ failed: true }));
        if (refresh && updated.failed && previous?.headline) {
          setRefreshError(updated.limited ? 'Daily limit reached. Your last plan is here.' : 'Couldn’t update. Your last plan is here.');
          return previous;
        }
        return updated;
      }, { revalidate: false });
    } finally { setRequesting(false); }
  }
  const note = data?.headline && data.focus && data.findings?.length === 3 ? data : null;
  return { note, data, ask, refreshError, loading: requesting || isLoading, requesting, failed: !!(error || data?.failed) };
}

export function WeeklyCoachCard(props: WeekProps & { timezone: string; actionFor?: (detail: string) => React.ReactNode }) {
  const { uid, start } = props;
  const upgrade = useUIStore(s => s.setPremiumModalOpen);
  const [busy, setBusy] = useState(false);
  const { note, data, ask, refreshError, loading: isLoading, requesting: requested, failed } = useWeeklyCoach(props);
  const plan = busy ? note?.findings?.[1]?.detail : note?.focus;
  if (data?.tooEarly) return null;
  return (
    <section id="weekly-coach" className={styles.coach} data-expanded={!!note}>
      <div className={styles.coachHeading}>
        <h2>Weekly AI coach</h2>
        {note && <button type="button" className={'plus-upgrade-button plus-club ' + styles.gold} disabled={requested}
          onClick={() => void ask(true)}><span className={styles.plus} role="img" aria-label="Frogress Plus" /><RefreshCw size={16} />{requested ? 'Updating…' : 'Update'}</button>}
      </div>
      {refreshError && <p role="alert">{refreshError}</p>}
      {!note && isLoading ? <p role="status">{requested ? 'Reading your week…' : 'Checking your weekly note…'}</p>
        : !note && failed ? <p role="alert">{data?.limited ? 'Daily limit reached. Try again tomorrow.' : 'Couldn’t reach your coach. Your weekly plan is still available.'}</p>
        : note ? <>
          <h3>{note.headline}</h3>
          <p>{note.takeaway}</p>
          <details className={styles.reason}><summary>What the coach noticed</summary><p>{note.findings?.[0].detail}</p></details>
          <div className={styles.switcher} aria-label="Choose your experiment">
            {['My plan', 'Busy day version'].map((label, i) => <button key={label} type="button"
              aria-pressed={busy === !!i} onClick={() => setBusy(!!i)}>{label}</button>)}
          </div>
          {plan && <><p className={styles.plan}>{plan}</p><PinPlan uid={uid} start={start} text={plan} /></>}
          {note.findings && props.actionFor?.(note.findings[0].detail)}
          <p><strong>At week’s end</strong> · {note.findings?.[2].detail}</p>
        </> : <p>Get a personal plan and a shortcut for busy days. Task names stay private.</p>}
      {!isLoading && !note && !data?.limited && <button type="button" className={'plus-upgrade-button plus-club ' + styles.gold} onClick={() => {
        if (data?.locked) return upgrade(true, 'insights_weekly');
        void ask();
      }}>
        <span className={styles.plus} role="img" aria-label="Frogress Plus" />
        {data?.locked ? 'Unlock with Plus' : failed ? 'Try again' : 'Read my week'}
      </button>}
    </section>
  );
}
