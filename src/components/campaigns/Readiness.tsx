'use client';

import { useEffect } from 'react';
import useSWR from 'swr';
import { useTradeReadiness } from '@/hooks/useReadyTrades';
import { weeklyFacts } from '@/lib/campaigns/weeklyFacts';
import { emitCampaignTrigger } from '@/lib/campaigns/orchestrator';
import type { Rarity } from '@/lib/skins/catalog';

export function TradeTrigger({ session }: { session: number }) {
  const trades = useTradeReadiness(true, true);
  const spares = Math.max(0, ...Object.keys(trades.byRarity).map((r) => trades.sparesByRarity[r as Rarity] ?? 0));
  useEffect(() => {
    if (spares) emitCampaignTrigger('trade_ready', { spares });
  }, [spares, session]);
  return null;
}

async function readyWeek() {
  const zone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  const stats = await fetch('/api/insights?days=7&timezone=' + zone);
  if (!stats.ok) return null;
  const facts = weeklyFacts(await stats.json());
  if (facts.thisWeek.planned < 3) return null;
  const res = await fetch('/api/insights/weekly?timezone=' + zone, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(facts),
  });
  if (!res.ok) return null;
  const note = await res.json();
  return note.headline && note.takeaway && note.findings?.length ? String(note.weekKey) : null;
}

export function WeeklyTrigger({ uid, session }: { uid: string; session: number }) {
  const { data } = useSWR(['campaign-week', uid, session], readyWeek, { revalidateOnFocus: false, shouldRetryOnError: false });
  useEffect(() => {
    if (data) emitCampaignTrigger('weekly_ready', { week: data });
  }, [data]);
  return null;
}
