'use client';

import dynamic from 'next/dynamic';
import { Play, Pin, X } from 'lucide-react';
import { useState } from 'react';
import { acknowledge, usePlan, useReport, useWeek } from './useReport';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { weeklyArt } from '@/lib/insights/rotation';
import { shiftYMD } from '@/lib/weekStart';
import styles from './Patterns.module.css';

const Recap = dynamic(() => import('./WeeklyRecap'), { ssr: false });

export function HomeReview({ uid }: { uid: string }) {
  const week = useWeek();
  const { plan, save, failed } = usePlan(uid, week.start);
  const { data } = useReport(week.today === week.start ? uid : undefined, 7, week);
  const [open, setOpen] = useState(false);
  const [skipped, setSkipped] = useState('');
  const [closed, setClosed] = useState('');
  const key = 'frogress.recap.' + uid;
  const closedKey = 'frogress.recap.closed.' + uid;
  const ready = data && data.summary.activeDays > 0 && shiftYMD(data.range.to, 1) === week.today;
  const cover = ready ? weeklyArt(uid, data.range.from).cover : undefined;
  let compact = skipped === week.today;
  let hidden = closed === week.today;
  if (ready) {
    try {
      compact ||= localStorage.getItem(key) === week.today;
      hidden ||= localStorage.getItem(closedKey) === week.today;
    } catch { /* session only */ }
  }
  const shown = ready && !hidden;
  function dismiss() {
    setSkipped(week.today);
    try { localStorage.setItem(key, week.today); } catch { /* session only */ }
  }
  function close() {
    setClosed(week.today);
    try { localStorage.setItem(closedKey, week.today); } catch { /* session only */ }
  }
  if (!plan && !shown) return null;
  return (
    <div className={styles.home}>
      {shown && <>
        <div className={compact ? styles.replay : styles.invite} style={!compact && cover ? {
          background: 'linear-gradient(125deg,' + cover.top + ',' + cover.bottom + ')', color: cover.ink,
        } : undefined}>
          <button type="button" onClick={() => {
            dismiss();
            setOpen(true);
            trackAnalyticsEvent('weekly_recap', { action: 'open', source: 'today' });
          }}>
            {!compact && cover && <span className={styles.miniFrog} style={{ backgroundImage: 'url(' + cover.src + ')' }} />}
            <Play size={15} fill="currentColor" />
            {compact ? 'Watch weekly recap' : 'Your week in review'}
          </button>
          <button type="button" aria-label={compact ? 'Hide weekly recap' : 'Skip weekly recap'} onClick={() => {
            if (compact) {
              close();
              trackAnalyticsEvent('weekly_recap', { action: 'hide' });
              return;
            }
            dismiss();
            acknowledge(data.range.from);
            trackAnalyticsEvent('weekly_recap', { action: 'skip' });
          }}><X size={18} /></button>
        </div>
        {open && <Recap uid={uid} data={data} onClose={() => setOpen(false)} />}
      </>}
      {plan && <div className={styles.saved}><Pin size={16} /><span>{plan}</span>
        <button type="button" aria-label="Unpin weekly plan" onClick={() => save('')}><X size={16} /></button>
      </div>}
      {failed && <p role="alert">Couldn’t update the pin on this device.</p>}
    </div>
  );
}
