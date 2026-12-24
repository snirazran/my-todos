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
import { canInterrupt, clockFor, DAILY_NOTES, inEvening, notesToday } from '@/lib/notifications/policy';
import { nearGoal } from '@/lib/notifications/goals';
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

    if (!prefs || prefs.streaks === false || notesToday(prefs, todayKey) >= DAILY_NOTES ||
      !inEvening(prefs, clock) || !canInterrupt(prefs, clock, user.activeFrogodoroTimer) ||
      state.notif.saverIgnoredCount >= SAVER_MUTE_THRESHOLD ||
      state.notif.lastSaverSentDayKey === todayKey) continue;
    const { login, habits } = await riskFor(userId, state, todayKey, clock.timezone, config.saverMinStreak);
    if (!login && !habits.length) continue;
    const near = await nearGoal(userId, clock, habits.map(h => h.taskId)).catch(() => undefined);
    const habit = habits.find(h => h.taskId === near?.id) ?? habits[0];
    const targets = habit ? [habit, ...habits.filter(h => h !== habit)].map(h => h.taskId) : near ? [near.id] : [];
    const sent = await sendOptional({
      userId, category: 'streaks', day: todayKey,
      note: streakNote(user.frogName ?? '', {
        login, habit, near, covered: canRescue(shieldState, shieldConfig, 'login', todayKey),
      }, prefs.taskPreviews !== false, prefs.copyCursor),
      destination: {
        type: 'streak_saver', path: '/', day: todayKey, nextCount: login ? login + 1 : undefined,
        targets: targets.map(id => ({ id, date: todayKey })),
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
