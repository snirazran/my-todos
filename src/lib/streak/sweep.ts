import UserModel from '@/lib/models/User';
import type { UserDoc } from '@/lib/types/UserDoc';
import { previousDayKey } from '@/lib/quests/streak';
import {
  applyShieldCoverage,
  computeGap,
  loadLoginStreakConfig,
  readLoginStreakState,
  RESCUE_MIN_TASK_STREAK,
  SAVER_MUTE_THRESHOLD,
} from '@/lib/streak/loginStreak';
import {
  applyMonthlyGrant,
  canRescue,
  loadShieldConfig,
  readShieldState,
} from '@/lib/shields/engine';
import { isPremiumUser } from '@/lib/quests/engine';
import { findTaskStreaksAtRisk } from '@/lib/streak/taskStreaks';
import { recordShieldUsed, recordStreakBroken } from '@/lib/streak/analytics';
import { streakNote } from '@/lib/notifications/frogVoice';
import { canInterrupt, clockFor, inEvening } from '@/lib/notifications/policy';
import { sendOptional } from '@/lib/notifications/optional';

export async function riskFor(userId: string, state: ReturnType<typeof readLoginStreakState>,
  day: string, timezone: string, min: number) {
  const login = state.lastDayKey === previousDayKey(day) && state.count >= Math.max(2, min) ? state.count : 0;
  const habits = await findTaskStreaksAtRisk({
    userId, missedDayKey: day, timezone,
    protectedDays: new Set(state.protectedDayKeys), minStreak: RESCUE_MIN_TASK_STREAK,
  });
  return { login, habits };
}

export async function runLoginStreakSweep() {
  const config = await loadLoginStreakConfig();
  if (!config.isActive) {
    return { ok: true, skipped: 'inactive' as const };
  }
  const shieldConfig = await loadShieldConfig();

  const users = await UserModel.find({
    'quests.loginStreak.lastDayKey': { $exists: true, $ne: '' },
  })
    .select('_id premiumUntil frogName quests notificationPrefs activeFrogodoroTimer')
    .lean<UserDoc[]>()
    .exec();

  const results = {
    ok: true,
    scanned: users.length,
    covered: 0,
    freezePush: 0,
    saverPush: 0,
  };

  for (const user of users) {
    const userId = String(user._id);
    const prefs = user.notificationPrefs;
    const clock = clockFor(prefs ?? {});
    const todayKey = clock.day;

    let state = readLoginStreakState(user);
    let shieldState = applyMonthlyGrant(
      readShieldState(user),
      shieldConfig,
      isPremiumUser(user),
      todayKey,
    );

    if (state.lastDayKey !== todayKey) {
      const coverage = await applyShieldCoverage({
        userId,
        state,
        shieldState,
        shieldConfig,
        todayKey,
      });
      if (coverage) {
        state = coverage.state;
        shieldState = coverage.shieldState;
        results.covered += 1;
        await recordShieldUsed({
          userId,
          days: coverage.consumed,
          shieldCount: shieldState.count,
          streakLength: state.count,
          isPremium: isPremiumUser(user),
        });
      }
    }

    if (state.count >= 2 && computeGap(state.lastDayKey, todayKey) === 1) {
      await recordStreakBroken({
        userId,
        count: state.count,
        lastDayKey: state.lastDayKey,
        longestStreak: state.longestStreak,
        isPremium: isPremiumUser(user),
      });
    }

    if (!prefs || prefs.streaks === false || prefs.lastOptionalDay === todayKey ||
      !inEvening(prefs, clock) || !canInterrupt(prefs, clock, user.activeFrogodoroTimer) ||
      state.notif.saverIgnoredCount >= SAVER_MUTE_THRESHOLD ||
      state.notif.lastSaverSentDayKey === todayKey) continue;
    const { login, habits } = await riskFor(userId, state, todayKey, clock.timezone, config.saverMinStreak);
    if (!login && !habits.length) continue;
    const sent = await sendOptional({
      userId, category: 'streaks', day: todayKey,
      note: streakNote(user.frogName ?? '', login, habits.map(h => h.count),
        canRescue(shieldState, shieldConfig, 'login', todayKey), prefs.copyCursor),
      destination: {
        type: 'streak_saver', path: '/', day: todayKey, nextCount: login ? login + 1 : undefined,
        targets: habits.map(h => ({ id: h.taskId, date: todayKey })),
      },
      filter: {
        'quests.loginStreak.notif.lastSaverSentDayKey': { $ne: todayKey },
        'quests.loginStreak.lastDayKey': state.lastDayKey,
      },
      writes: { 'quests.loginStreak.notif.lastSaverSentDayKey': todayKey },
    });
    if (sent) results.saverPush++;
  }
  return results;
}
