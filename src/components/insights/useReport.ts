'use client';

import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { useUIStore } from '@/lib/uiStore';
import { getZonedToday } from '@/lib/utils';
import { startOfWeekYMD } from '@/lib/weekStart';
import type { InsightData, RangeDays } from '@/lib/insights/report';

function clock() {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  return { timezone, today: getZonedToday(timezone) };
}

export function acknowledge(from: string) {
  const params = new URLSearchParams({ from, timezone: clock().timezone });
  void fetch('/api/insights?' + params, { method: 'PATCH', keepalive: true }).catch(() => {});
}

export function useWeek() {
  const startsOn = useUIStore(s => s.weekStartsOn);
  const [date, setDate] = useState(clock);
  useEffect(() => {
    function refresh() {
      const next = clock();
      setDate(old => old.today === next.today && old.timezone === next.timezone ? old : next);
    }
    const timer = setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return { ...date, start: startOfWeekYMD(date.today, startsOn) };
}

export function useReport(uid: string | undefined, days: RangeDays, week: ReturnType<typeof useWeek>) {
  return useSWR<InsightData>(
    uid ? ['patterns', uid, days, week.start, week.today, week.timezone] : null,
    async () => {
      const res = await fetch(`/api/insights?days=${days}&timezone=${encodeURIComponent(week.timezone)}`);
      if (!res.ok) throw new Error('Could not load patterns');
      return res.json();
    }, { revalidateOnFocus: false, dedupingInterval: 30_000, errorRetryCount: 1 },
  );
}

// Local, account-scoped, with one replaceable intention per week.
export function usePlan(uid: string, start: string) {
  const key = 'frogress.plan.' + uid;
  const [plan, setPlan] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    function read() {
      try {
        const saved = JSON.parse(localStorage.getItem(key) || 'null');
        setPlan(saved?.start === start && typeof saved.text === 'string' ? saved.text : '');
      } catch { setPlan(''); }
    }
    read();
    window.addEventListener('storage', read);
    window.addEventListener('frogress:plan', read);
    return () => {
      window.removeEventListener('storage', read);
      window.removeEventListener('frogress:plan', read);
    };
  }, [key, start]);
  function save(text: string) {
    try {
      if (text) localStorage.setItem(key, JSON.stringify({ start, text }));
      else localStorage.removeItem(key);
      setFailed(false);
      window.dispatchEvent(new Event('frogress:plan'));
    } catch { setFailed(true); }
  }
  return { plan, save, failed };
}
