export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import TaskModel, { type TaskDoc } from '@/lib/models/Task';
import { dayCandidateFilter, occursOnDate, isCompletedOnDate } from '@/lib/taskOccurrence';
import type { UserDoc } from '@/lib/types/UserDoc';
import { runWishlistDealAlerts } from '@/lib/skins/wishlistAlerts';
import { riskFor, runLoginStreakSweep } from '@/lib/streak/sweep';
import { loadLoginStreakConfig, readLoginStreakState, SAVER_MUTE_THRESHOLD } from '@/lib/streak/loginStreak';
import { roomConceptFor } from '@/lib/room/conceptServer';
import { adventureBoostMinutes, buildAdventureStatus } from '@/lib/adventure/adventure';
import { storyEpisodeAt } from '@/lib/adventure/story';
import { flyDay } from '@/lib/flyChallenge';
import FlyGameRun from '@/lib/models/FlyGameRun';
import { dailyRunId } from '@/lib/flyChallengeServer';
import { buddyNote, companionNote, recapNote, trainNote } from '@/lib/notifications/frogVoice';
import { weeklyArt } from '@/lib/insights/rotation';
import { canInterrupt, clockFor, freshTrip, HOUR, inEvening, routinePaused } from '@/lib/notifications/policy';
import { boardingTasks, giftTasks, readyTasks } from '@/lib/notifications/goals';
import { sendOptional } from '@/lib/notifications/optional';
import { flushSocialQueue } from '@/lib/buddy/push';
import { recapDue } from '@/lib/notifications/recap';
import { buildReport, reportRange } from '@/lib/insights/report';
import { normalizeWeekStart } from '@/lib/weekStart';

const CRON_SECRET = process.env.CRON_SECRET;

async function chooseNote(user: UserDoc, config: Awaited<ReturnType<typeof loadLoginStreakConfig>>) {
  const { notificationPrefs: prefs, frogName = '', adventure: record } = user;
  const userId = String(user._id);
  if (!prefs) return;
  const clock = clockFor(prefs);
  const { day, timezone, now, minute } = clock;
  if (!canInterrupt(prefs, clock, user.activeFrogodoroTimer)) return;
  const startsOn = normalizeWeekStart(user.weekStartsOn);
  if (recapDue(prefs, clock, startsOn)) {
    const range = reportRange(day, startsOn, 7);
    const dates = { $gte: range.from, $lte: range.to };
    // Only fetch potential wins. Apply the same occurrence rules as the recap.
    const tasks = await TaskModel.find({ userId, isTutorial: { $ne: true }, $or: [
      { completedDates: { $elemMatch: dates } }, { type: 'regular', date: dates, completed: true },
      { frogodoroSessions: { $elemMatch: { date: dates, focusTime: { $gt: 0 } } } },
    ] }).lean<TaskDoc[]>();
    if (tasks.length && buildReport(tasks, [], range, timezone).summary.activeDays) {
      const sent = await sendOptional({
        userId, day, category: 'weeklyRecap',
        note: recapNote(frogName, weeklyArt(userId, range.from).cover),
        destination: { type: 'weekly_recap', path: '/insights?recap=' + range.from, day },
        filter: { 'notificationPrefs.lastRecapDay': { $ne: day } },
        writes: { 'notificationPrefs.lastRecapDay': day },
      });
      if (sent) return 'weekly_recap';
    }
  }
  const room = roomConceptFor(user.email);
  const status = buildAdventureStatus({
    record, charge: user.adventureCharge, flyDaily: user.wardrobe?.flyDaily,
    today: day, timezone, now,
  });
  const story = room && prefs.trainStories !== false && record && !record.talk &&
    !record.backPushed && !record.returnSeen && status.endsAt && freshTrip(status.endsAt, clock);
  const goal = prefs.progressNotes !== false && inEvening(prefs, clock, prefs.eveningMinutes == null ? 1170 : 1230) && !routinePaused(prefs, now);
  const queue = prefs.buddyQueue?.filter(item => item.date === day && now - +new Date(item.at) < 2 * HOUR);
  if (prefs.lastOptionalDay !== day && (story || goal || queue?.length)) {
    const state = readLoginStreakState(user);
    if (config.isActive && prefs.streaks !== false && state.lastDayKey &&
        state.notif.saverIgnoredCount < SAVER_MUTE_THRESHOLD && state.notif.lastSaverSentDayKey !== day) {
      const { login, habits } = await riskFor(userId, state, day, timezone, config.saverMinStreak);
      if (login || habits.length) return;
    }
    if (story && record && status.endsAt && status.startedAt) {
      const episode = storyEpisodeAt(user.adventureBook?.story?.next ?? 0);
      const sent = await sendOptional({
        userId, day, category: 'trainStories',
        note: trainNote(frogName, episode, adventureBoostMinutes(record)),
        destination: { type: 'adventure_back', path: '/', episode: episode.id, trip: status.startedAt },
        ttl: status.endsAt + 2 * HOUR - now,
        filter: {
          'adventure.startedAt': record.startedAt, 'adventure.returnSeen': { $ne: true },
          'adventure.backPushed': { $ne: true }, 'adventure.talk': { $exists: false },
        },
      });
      if (sent) {
        await UserModel.updateOne({ _id: userId, 'adventure.startedAt': record.startedAt },
          { $set: { 'adventure.backPushed': true } });
        return 'adventure_back';
      }
      return;
    }
    if (goal) {
      const tasks = await TaskModel.find(dayCandidateFilter(userId, day)).lean<TaskDoc[]>();
      const open = readyTasks(tasks, clock);
      const train = room ? boardingTasks(status, open) : [];
      const boarding = train.length > 0;
      const eligible = boarding ? train : await giftTasks(userId, clock, open);
      if (!eligible.length) return;
      const type = boarding ? 'train_ready' : 'leap_reminder';
      const sent = await sendOptional({
        userId, day, category: 'progressNotes',
        note: companionNote(frogName, boarding ? 'train' : 'gift', prefs.copyCursor),
        destination: { type, path: '/', day, targets: eligible.map(t => ({ id: t.id, date: day })) },
      });
      if (sent) return type;
    }
  }
  if (prefs.buddyUpdates !== false && prefs.lastOptionalDay !== day && queue?.length) {
    const tasks = await TaskModel.find({ userId, id: { $in: queue.map(item => item.id) },
      deletedAt: { $exists: false }, bondId: { $exists: true } }).lean<TaskDoc[]>();
    const current = tasks.filter(t => occursOnDate(t, day, timezone));
    if (current.length) {
      const note = current.length > 1
        ? { title: 'Goal Buddies', template: 'buddy_group', body: `Your buddies finished ${current.length} shared tasks. I put them together.` }
        : buddyNote(isCompletedOnDate(current[0], day));
      const sent = await sendOptional({
        userId, day, category: 'buddyUpdates', note,
        destination: { type: 'buddy_completed', path: '/', day, targets: current.map(t => ({ id: t.id, date: day })) },
      });
      if (sent) {
        await UserModel.updateOne({ _id: userId },
          { $pull: { 'notificationPrefs.buddyQueue': { at: { $lte: new Date(now) } } } });
        return 'buddy_completed';
      }
    }
  }
  if (prefs.flyCatch && minute >= 12 * 60 && minute < 13 * 60) {
    const game = flyDay(now);
    if (prefs.lastFlyCatchDay === game.day || await FlyGameRun.exists({ _id: dailyRunId(game.day, userId) })) return;
    const sent = await sendOptional({
      userId, day, category: 'flyCatch', note: companionNote(frogName, 'game', prefs.copyCursor),
      destination: { type: 'fly_catch', path: `/fly-catch?from=reminder&day=${game.day}` },
      filter: { 'notificationPrefs.lastFlyCatchDay': { $ne: game.day } },
      writes: { 'notificationPrefs.lastFlyCatchDay': game.day },
      ttl: Math.min(HOUR, Date.parse(game.day) + 24 * HOUR - now),
    });
    if (sent) return 'fly_catch';
  }
}

export async function GET(req: NextRequest) {
  // Verify cron secret to prevent unauthorized calls
  const authHeader = req.headers.get('authorization');
  if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await connectMongo();

  const streakSweep = await runLoginStreakSweep().catch((err) => {
    console.error('Login streak sweep failed:', err);
    return null;
  });

  const config = await loadLoginStreakConfig();
  const users = await UserModel.find({
    'notificationPrefs.enabled': true,
    'notificationPrefs.fcmTokens.0': { $exists: true },
  }).select('_id email weekStartsOn notificationPrefs frogName adventure adventureBook adventureCharge wardrobe.flyDaily quests.loginStreak activeFrogodoroTimer')
    .lean<UserDoc[]>();
  const counts: Record<string, number> = {};
  let failed = 0;
  for (const user of users) {
    try {
      const type = await flushSocialQueue(String(user._id), user) ? 'pond_mail' : await chooseNote(user, config);
      if (type) counts[type] = (counts[type] ?? 0) + 1;
    } catch {
      failed++;
    }
  }
  const deals = await runWishlistDealAlerts().catch(() => {
    failed++;
    return { sent: 0 };
  });
  return NextResponse.json({
    ok: true, processed: users.length, failed, streakSweep, counts,
    sent: Object.values(counts).reduce((sum, count) => sum + count, 0) + deals.sent,
    adventureBack: { scanned: users.length, sent: counts.adventure_back ?? 0 },
    deals: deals.sent,
  });
}
