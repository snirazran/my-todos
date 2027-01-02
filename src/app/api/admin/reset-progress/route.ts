import mongoose from 'mongoose';
import { NextResponse } from 'next/server';
import { requireAdminUserId } from '@/lib/adminAuth';
import connectMongo from '@/lib/mongoose';
import FocusSessionModel from '@/lib/models/FocusSession';
import LeapWeekModel from '@/lib/models/LeapWeek';
import QuestModel from '@/lib/models/Quest';
import QuestCounterModel from '@/lib/models/QuestCounter';
import TaskModel from '@/lib/models/Task';
import UserModel from '@/lib/models/User';
import WeeklyInsightModel from '@/lib/models/WeeklyInsight';

export async function POST() {
  try {
    const userId = await requireAdminUserId();
    await connectMongo();

    await Promise.all([
      TaskModel.updateMany(
        { userId },
        {
          $set: {
            completed: false,
            completedDates: [],
            lateCompletedDates: [],
            frogodoroSessions: [],
          },
          $unset: {
            completedAtByDate: 1,
            checklistDoneByDate: 1,
            checklistBudgetByDate: 1,
          },
        },
      ),
      TaskModel.updateMany(
        { userId, 'checklist.0': { $exists: true } },
        { $set: { 'checklist.$[].done': false } },
      ),
      FocusSessionModel.deleteMany({ userId }),
      QuestModel.deleteMany({ userId }),
      QuestCounterModel.deleteMany({ userId }),
      LeapWeekModel.deleteMany({ userId }),
      WeeklyInsightModel.deleteMany({ userId }),
      mongoose.connection.db?.collection('pacts').deleteMany({ userId }),
    ]);

    const result = await UserModel.updateOne(
      { _id: userId },
      {
        $set: {
          'statistics.daily': {
            date: '',
            dailyTasksCount: 0,
            dailyMilestoneGifts: 0,
            completedTaskIds: [],
            taskCountAtLastGift: 0,
          },
        },
        $unset: {
          milestones: 1,
          'social.pinnedBadgeId': 1,
          'quests.loginStreak': 1,
          'quests.leap': 1,
          'quests.pactStreak': 1,
          'quests.seasons': 1,
          'wardrobe.flyDaily': 1,
          'wardrobe.focusFlyDaily': 1,
          'wardrobe.deepFocusDaily': 1,
          'wardrobe.overflowJar': 1,
          adventure: 1,
          adventureCharge: 1,
          adventureBook: 1,
          countdownGala: 1,
          dailyRewards: 1,
          dailyQuestReroll: 1,
          taskStreakQueue: 1,
        },
      },
    );
    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not reset progress' },
      { status: 400 },
    );
  }
}
