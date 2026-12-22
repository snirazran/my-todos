import mongoose from 'mongoose';
import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import { shiftYMD } from '@/lib/weekStart';
import type { LeapConfigView, LeapJoin, LeapWeekResult } from './types';

export type LeapState = {
  v: 2;
  league: number;
  leagueWeeks: number;
  bestLeague: number;
  landed: number;
  settledThrough: string;
  startedWeek: string;
  coveredWeek: string;
  firstGiftDone: boolean;
  hopsTotal: number;
  pendingResult: LeapWeekResult | null;
  pendingJoin: LeapJoin | null;
};

const n = (value: unknown, min = 0) =>
  Math.max(min, Math.floor(Number(value) || 0));
const s = (value: unknown) => (typeof value === 'string' ? value : '');

function readJoin(raw: unknown): LeapJoin | null {
  if (!raw || typeof raw !== 'object') return null;
  const entry = raw as { weekKey?: unknown; giftIds?: unknown; held?: unknown };
  return {
    weekKey: s(entry.weekKey),
    giftIds: Array.isArray(entry.giftIds)
      ? entry.giftIds.filter((id): id is string => typeof id === 'string')
      : [],
    held: entry.held === true,
  };
}

export function readLeapState(user: any): LeapState | null {
  const raw = user?.quests?.leap;
  if (!raw || typeof raw !== 'object' || raw.v !== 2) return null;
  return {
    v: 2,
    league: n(raw.league),
    leagueWeeks: n(raw.leagueWeeks),
    bestLeague: n(raw.bestLeague),
    landed: n(raw.landed),
    settledThrough: s(raw.settledThrough),
    startedWeek: s(raw.startedWeek),
    coveredWeek: s(raw.coveredWeek),
    firstGiftDone: !!raw.luck?.firstDone,
    hopsTotal: n(raw.hopsTotal),
    pendingResult:
      raw.pendingResult && typeof raw.pendingResult === 'object'
        ? (raw.pendingResult as LeapWeekResult)
        : null,
    pendingJoin: readJoin(raw.pendingJoin),
  };
}

async function continueLegacyLeapTasks(userId: string, currentWeek: string) {
  try {
    const db = mongoose.connection.db;
    if (!db) return;
    const pacts = await db
      .collection('pacts')
      .find(
        { userId, weekKey: { $gte: currentWeek } },
        { projection: { taskIds: 1, weekKey: 1 } },
      )
      .toArray();
    for (const pact of pacts) {
      const taskIds = Array.isArray(pact.taskIds) ? pact.taskIds : [];
      if (!taskIds.length || typeof pact.weekKey !== 'string') continue;
      await db.collection('tasks').updateMany(
        {
          userId,
          id: { $in: taskIds },
          type: 'weekly',
          repeatEndDate: shiftYMD(pact.weekKey, 6),
        },
        { $unset: { repeatEndDate: '' } },
      );
    }
  } catch {
    return;
  }
}

export async function ensureLeapState(args: {
  userId: string;
  user: any;
  currentWeek: string;
  config: LeapConfigView;
}): Promise<LeapState> {
  const existing = readLeapState(args.user);
  if (existing) return existing;

  await connectMongo();
  const draft = args.user?.quests?.leap;
  const legacy = args.user?.quests?.pactStreak ?? {};
  const top = Math.max(0, args.config.leagues.length - 1);
  const twoWeeksAgo = shiftYMD(args.currentWeek, -14);
  const legacyWeeks = n(legacy.weeks);
  const lastKept = s(legacy.lastKeptWeek);
  const alive = legacyWeeks > 0 && !!lastKept && lastKept >= twoWeeksAgo;
  const league = alive ? Math.min(top, 2, legacyWeeks) : 0;
  const fromDraft = draft && typeof draft === 'object' && draft.v === 1;

  const state: LeapState = {
    v: 2,
    league,
    leagueWeeks: 0,
    bestLeague: league,
    landed: fromDraft ? n(draft.landed) : 0,
    settledThrough:
      (fromDraft && s(draft.settledThrough)) || shiftYMD(args.currentWeek, -7),
    startedWeek: (fromDraft && s(draft.startedWeek)) || args.currentWeek,
    coveredWeek: '',
    firstGiftDone: fromDraft ? !!draft.luck?.firstDone : false,
    hopsTotal: fromDraft ? n(draft.hopsTotal) : 0,
    pendingResult: null,
    pendingJoin: null,
  };

  const { firstGiftDone, ...stored } = state;
  const res = await UserModel.updateOne(
    { _id: args.userId, 'quests.leap.v': { $ne: 2 } },
    { $set: { 'quests.leap': { ...stored, luck: { firstDone: firstGiftDone } } } },
  );
  if (res.modifiedCount === 0) {
    const fresh = await UserModel.findById(args.userId).select('quests').lean();
    return readLeapState(fresh) ?? state;
  }
  if (!fromDraft && legacy && typeof legacy === 'object' && Object.keys(legacy).length) {
    await continueLegacyLeapTasks(args.userId, args.currentWeek);
  }
  return state;
}

export function clampLeague(config: LeapConfigView, league: number) {
  return Math.min(Math.max(0, league), Math.max(0, config.leagues.length - 1));
}
