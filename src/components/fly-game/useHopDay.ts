'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/AuthContext';
import { mutateInventoryCaches } from '@/hooks/useInventory';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { randomUUID } from '@/lib/uuid';
import { flyDay, type FlyBoard } from '@/lib/flyChallenge';
import { hopSeed, type HopStats } from '@/lib/thornHop';
import { GameError, postGame, readLocal, refreshFlyStatus, saveLocal, saveReward, submitHop, useFlyData } from './flyClient';

type Pending = { day: string; taps: number[]; token: string; playerName: string; score: number };
type LocalDay = { day: string; tries: number; best: number; pending?: Pending };
type LocalRecord = { best: number };

export type HopResult = {
  stats: HopStats;
  previous: number;
  dayBest: boolean;
  record: boolean;
};

const emptyDay = (day: string): LocalDay => ({ day, tries: 0, best: 0 });

export function useHopDay(source: string, playing: boolean) {
  const { user, loading } = useAuth();
  const uid = user?.uid;
  const key = 'frogress.hop.' + (uid ?? 'visitor');
  const today = useFlyData<FlyBoard>('today', uid, !loading && !playing);
  const { data: board, mutate: refresh } = today;
  const day = board?.day ?? flyDay().day;
  const [local, setLocal] = useState<LocalDay>(() => readLocal<LocalDay>(key) ?? emptyDay(day));
  const [record, setRecord] = useState<LocalRecord>(() => readLocal<LocalRecord>(key + '.record') ?? { best: 0 });
  const [notice, setNotice] = useState('');
  const [reward, setReward] = useState(0);
  const sending = useRef(false);
  const claimed = useRef(false);

  const current = local.day === day ? local : emptyDay(day);
  const best = Math.max(current.best, board?.result?.score ?? 0);
  const allTime = Math.max(record.best, board?.best ?? 0, best);

  const write = useCallback((change: (value: LocalDay) => LocalDay) => {
    const next = change(readLocal<LocalDay>(key) ?? emptyDay(flyDay().day));
    saveLocal(key, next);
    setLocal(next);
  }, [key]);

  const send = useCallback(async () => {
    const pending = readLocal<LocalDay>(key)?.pending;
    if (!pending || sending.current) return;
    sending.current = true;
    const { score, ...run } = pending;
    const settle = () => write(value => value.pending?.token === pending.token ? { ...value, pending: undefined } : value);
    try {
      const saved = await submitHop(run);
      settle();
      setNotice('');
      if (uid) {
        refreshFlyStatus();
        if (saved.reward > 0 && !claimed.current) {
          claimed.current = true;
          const claim = await postGame<{ amount: number }>({
            action: 'claim', runId: saved.runId, token: pending.token,
          }).catch(() => null);
          if (claim) {
            setReward(claim.amount);
            mutateInventoryCaches();
          }
        }
        void refresh();
      } else if (saved.reward > 0) {
        saveReward(saved.runId, pending.token, score);
        setReward(saved.reward);
      }
    } catch (error) {
      const refused = error instanceof GameError && (error.status === 409 || error.status === 422);
      if (refused) settle();
      setNotice(refused ? 'That run couldn’t be posted.' : uid ? 'Score saved on this device. We’ll post it when you’re back online.' : '');
    } finally {
      sending.current = false;
    }
    const waiting = readLocal<LocalDay>(key)?.pending;
    if (waiting && waiting.token !== pending.token) void send();
  }, [key, uid, refresh, write]);

  useEffect(() => {
    if (board?.rewardClaimed) claimed.current = true;
  }, [board?.rewardClaimed]);

  const boardDay = board?.day;
  useEffect(() => {
    if (!loading && boardDay) void send();
  }, [loading, boardDay, send]);

  function begin() {
    trackAnalyticsEvent('fly_game_started', { source, mode: uid ? 'daily' : 'practice' });
    return { day, seed: hopSeed(day), best };
  }

  function finish(run: { day: string; best: number }, stats: HopStats, taps: number[], playerName: string): HopResult {
    trackAnalyticsEvent('fly_game_completed', { score: stats.score, catches: stats.flies, source, mode: uid ? 'daily' : 'practice' });
    const first = !(uid ? board?.attempted : current.tries);
    const dayBest = stats.score > run.best;
    write(value => {
      const base = value.day === run.day ? value : { ...emptyDay(run.day), pending: value.pending };
      return {
        ...base,
        tries: base.tries + 1,
        best: Math.max(base.best, stats.score),
        pending: dayBest || (first && !base.pending)
          ? { day: run.day, taps, token: randomUUID() + randomUUID(), playerName, score: stats.score }
          : base.pending,
      };
    });
    const result = { stats, previous: run.best, dayBest, record: allTime > 0 && stats.score > allTime };
    if (stats.score > record.best) {
      const next = { best: stats.score };
      setRecord(next);
      saveLocal(key + '.record', next);
    }
    void send();
    return result;
  }

  return { user, uid, loading, today, board, day, best, allTime, tries: current.tries, notice, reward, begin, finish };
}
