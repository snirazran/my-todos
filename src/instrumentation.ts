import * as Sentry from '@sentry/nextjs';

export async function register() {
  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('./sentry.edge.config');
    return;
  }
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  await import('./sentry.server.config');
  const { startEconomyScale } = await import('@/lib/economyScaleTicker');
  await startEconomyScale();
  const { startBackgroundRetire } = await import('@/lib/backgroundRetireTicker');
  await startBackgroundRetire();
  const { startFrogodoroTicker } = await import('@/lib/frogodoroTicker');
  startFrogodoroTicker();
  const { startLoginStreakTicker } = await import('@/lib/streakTicker');
  startLoginStreakTicker();
  const { startCalendarSyncTicker } = await import('@/lib/calendarSyncTicker');
  startCalendarSyncTicker();
  const { startPlusTicker } = await import('@/lib/plusTicker');
  startPlusTicker();
  const { startAttributionTicker } = await import('@/lib/attributionTicker');
  startAttributionTicker();
  const { startSeasonTicker } = await import('@/lib/seasonTicker');
  startSeasonTicker();
}

export const onRequestError = Sentry.captureRequestError;
