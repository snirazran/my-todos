'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/AuthContext';
import { mutateInventoryCaches } from '@/hooks/useInventory';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { primeCatchSounds } from '@/lib/catchSounds';
import { randomUUID } from '@/lib/uuid';
import { COUNTDOWN_MS, SAVE_WINDOW_MS, flyDay, replaySwarm, type FlyBoard } from '@/lib/flyChallenge';
import { FLY_GAME_DURATION_MS, type FlyGameStats } from '@/lib/flyGame';
import {
  GameError, postGame, readLocal, refreshFlyStatus, saveLocal,
  saveReward, submitRun, useFlyData, type Run,
} from './flyClient';

type Result = {
  run: Run;
  stats: FlyGameStats;
  reward?: number;
  best?: boolean;
  practiceBest?: number;
  improvement?: number;
};
type Ticket = { runId: string; seed: number; elapsed: number };
type PendingStart = { token: string; day: string; requestedAt: number };

export function useFlyRound(source: string) {
  const { user, loading } = useAuth();
  const uid = user?.uid;
  const key = 'frogress.fly-round.' + uid;
  const [run, setRun] = useState<Run | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [starting, setStarting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(false);
  const [notice, setNotice] = useState('');
  const today = useFlyData<FlyBoard>('today', uid, !loading && !run);
  const { data: board, mutate: refresh } = today;
  const [pendingStart, setPendingStart] = useState<PendingStart | null>(() => {
    if (!uid) return null;
    const request = readLocal<PendingStart>(key + '.pending');
    return request && Date.now() - request.requestedAt < SAVE_WINDOW_MS ? request : null;
  });
  const resuming = !!pendingStart && pendingStart.day === board?.day && !board?.result;
  const busy = useRef(false);
  const restored = useRef('');
  const previousBest = useRef(0);
  const rewardClaimed = useRef(false);

  const finish = useCallback(async (attempt: Run, stats: FlyGameStats) => {
    const daily = attempt.mode === 'daily';
    const completed: Result = { run: attempt, stats, best: daily && stats.score > previousBest.current };
    if (!daily) {
      const practiceKey = key + '.practice';
      const record = readLocal<{ day: string; score: number }>(practiceKey);
      const previous = record?.day === attempt.day ? record.score : undefined;
      completed.practiceBest = Math.max(previous ?? 0, stats.score);
      if (previous !== undefined && stats.score > previous) completed.improvement = stats.score - previous;
      saveLocal(practiceKey, { day: attempt.day, score: completed.practiceBest });
    }
    setResult(completed);
    setRun(null);
    setRetry(false);
    setNotice('');
    if (!attempt.runId) return;
    setSaving(true);
    try {
      const { result: verified, reward } = await submitRun(attempt);
      if (daily) {
        saveLocal(key, null);
        refreshFlyStatus();
      }
      setResult({ ...completed, stats: verified });
      if (reward > 0 && !rewardClaimed.current) {
        if (!daily) {
          saveReward(attempt, reward);
          setResult({ ...completed, stats: verified, reward });
        } else {
          try {
            const claim = await postGame<{ amount: number }>({
              action: 'claim', runId: attempt.runId, token: attempt.token,
            });
            setResult({ ...completed, stats: verified, reward: claim.amount });
            mutateInventoryCaches();
          } catch (e) {
            if (!(e instanceof GameError && e.status === 409)) {
              saveReward(attempt, reward);
              setNotice('Score saved. Your starter flies will retry when you reopen Frogress.');
            }
          }
        }
      }
    } catch {
      if (daily) {
        const canRetry = Date.now() - attempt.startsAt + COUNTDOWN_MS < SAVE_WINDOW_MS;
        setNotice(canRetry ? 'Couldn’t post your score. Retry within five minutes of starting.' :
          'The submission window closed. This score is only on this device.');
        setRetry(canRetry);
        if (!canRetry) saveLocal(key, null);
      } else {
        setNotice('Practice complete. Starter flies are unavailable offline.');
      }
    } finally {
      setSaving(false);
    }
  }, [key]);

  useEffect(() => {
    if (loading || !uid || !board?.eligible || restored.current === key) return;
    restored.current = key;
    const saved = readLocal<Run>(key);
    if (!saved || saved.mode !== 'daily') return;
    const elapsed = Date.now() - saved.startsAt;
    const game = replaySwarm(saved.seed, saved.events);
    if (!game || elapsed + COUNTDOWN_MS >= SAVE_WINDOW_MS ||
        (board.day === saved.day && board.result)) {
      saveLocal(key, null);
      return;
    }
    previousBest.current = board.best;
    rewardClaimed.current = board.rewardClaimed;
    let frame = requestAnimationFrame(() => {
      frame = 0;
      if (busy.current) return;
      if (Date.now() - saved.startsAt >= FLY_GAME_DURATION_MS) void finish(saved, { ...game.stats });
      else setRun(saved);
    });
    return () => {
      if (frame) {
        cancelAnimationFrame(frame);
        restored.current = '';
      }
    };
  }, [loading, uid, board, key, finish]);

  useEffect(() => {
    if (!run && result?.run.mode === 'daily' && !saving && !retry) void refresh();
  }, [run, result, saving, retry, refresh]);

  const expired = !run && !saving && !retry && board && result?.run.day && result.run.day !== board.day;

  async function start(mode: Run['mode'], playerName: string) {
    const daily = mode === 'daily';
    if (busy.current || run || saving || (daily && (!board?.eligible || (board.attempted && !resuming)))) return;
    busy.current = true;
    setNotice('');
    setStarting(true);
    primeCatchSounds();
    const day = board?.day ?? flyDay().day;
    previousBest.current = board?.best ?? 0;
    rewardClaimed.current = !!board?.rewardClaimed;
    try {
      const token = daily && resuming ? pendingStart.token : randomUUID() + randomUUID();
      if (daily) {
        const request = { day, token, requestedAt: Date.now() };
        saveLocal(key + '.pending', request);
        setPendingStart(request);
      }
      let ticket: Ticket = { seed: crypto.getRandomValues(new Uint32Array(1))[0], elapsed: 0, runId: '' };
      if (daily || (!uid && board)) {
        try {
          ticket = await postGame<Ticket>({ action: 'start', mode, day, playerName, token });
        } catch (e) {
          if (daily) throw e;
        }
      }
      const attempt: Run = {
        mode, day, token, seed: ticket.seed, runId: ticket.runId, events: [],
        startsAt: Date.now() + COUNTDOWN_MS - ticket.elapsed,
      };
      if (daily) {
        saveLocal(key, attempt);
        saveLocal(key + '.pending', null);
        setPendingStart(null);
        refreshFlyStatus();
      }
      trackAnalyticsEvent('fly_game_started', { source, mode });
      setRetry(false);
      setResult(null);
      setRun(attempt);
    } catch (e) {
      if (e instanceof GameError && (e.status === 409 || e.status === 401)) {
        saveLocal(key + '.pending', null);
        setPendingStart(null);
      }
      setNotice(e instanceof GameError ? e.message : 'Couldn’t reach the pond. Try again.');
      void refresh();
    } finally {
      busy.current = false;
      setStarting(false);
    }
  }

  function end(stats: FlyGameStats) {
    if (!run) return;
    trackAnalyticsEvent('fly_game_completed', {
      score: stats.score, catches: stats.catches, misses: stats.misses, max_combo: stats.maxCombo,
      source, mode: run.mode,
    });
    void finish(run, stats);
  }

  return {
    user, uid, loading, key, today, board, run,
    result: expired ? null : result, notice: expired ? '' : notice,
    saving, starting, retry, resuming,
    start, end, resend: () => result && finish(result.run, result.stats),
    lobby: () => { setResult(null); setNotice(''); },
  };
}
