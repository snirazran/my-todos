import { logFlyGrant } from '@/lib/economy/ledger';
import type { TaskDoc } from '@/lib/models/Task';
import UserModel, { type UserDoc } from '@/lib/models/User';
import { getCachedCatalog } from '@/lib/skins/getCatalog';
import { notifyUserChanged } from '@/lib/taskSync';
import { getZonedYMD } from '@/lib/utils';
import { advancePuzzle, emptyPuzzle, GALA, puzzleView, type PuzzleAction } from './puzzle';
import type { DailyQuestProgressView } from './types';

type Account = Pick<UserDoc, 'countdownGala' | 'wardrobe' | 'timezoneGuard'>;
type Request = {
  userId: string;
  timezone: string;
  user: Account;
  tasks?: TaskDoc[];
  quests?: DailyQuestProgressView[];
  action?: PuzzleAction;
  revision?: number;
};

const outfit = Object.entries(GALA.outfit);
const ids = Object.values(GALA.outfit);

export function puzzleAccount(userId: string) {
  return UserModel.findById(userId)
    .select('wardrobe.flies timezoneGuard +countdownGala')
    .lean<Account | null>();
}

export async function syncPuzzle(request: Request) {
  const { userId, timezone, tasks, quests, action, revision } = request;
  let account = request.user;
  const now = new Date();
  for (let retry = 0; retry < 4; retry++) {
    const state = account.countdownGala ?? emptyPuzzle();
    const zone = account.timezoneGuard?.zone || timezone;
    const today = getZonedYMD(now, zone);
    const balance = account.wardrobe?.flies ?? 0;
    const view = puzzleView(state, today, balance);
    if (action && revision !== state.revision) return { conflict: true, puzzle: view };
    const taskDone = state.taskDay < today && tasks?.some(task => {
      const timestamp = task.completedAtByDate?.[today];
      return !task.isStarter && !task.isTutorial &&
        (task.type === 'regular' || task.type === 'weekly') && !!timestamp &&
        task.completedDates?.includes(today) && getZonedYMD(new Date(timestamp), zone) === today;
    });
    const questsDone = !!quests?.length && quests.every(q =>
      q.windowKey === today && q.logic.length > 0 &&
      q.logic.every(block => block.progress >= Math.max(1, block.target)),
    );
    const catalog = !state.grantedAt && (state.completedAt || action === 'buy5' || action?.startsWith('buyGap:') || state.pieces.length >= GALA.tiles - 2)
      ? await getCachedCatalog() : [];
    const outfitReady = outfit.every(([slot, id]) =>
      catalog.some(item => item.id === id && item.slot === slot && item.riveIndex > 0),
    );
    const result = advancePuzzle(state, {
      today, now: now.toISOString(), taskDone, questsDone, action, balance, outfitReady,
    });
    if (!result) return { conflict: true, puzzle: view };
    if (!result.changed) return { puzzle: state.dismissed ? null : view };
    const { delta, grant } = result;
    const filter: Record<string, unknown> = {
      _id: userId,
      'countdownGala.revision': state.revision || { $exists: false },
    };
    const set: Record<string, unknown> = { countdownGala: result.state };
    const inc: Record<string, number> = {};
    if (delta < 0) filter['wardrobe.flies'] = { $gte: -delta };
    if (delta) inc['wardrobe.flies'] = delta;
    if (grant) {
      for (const id of ids) {
        inc[`wardrobe.inventory.${id}`] = 1;
        set[`wardrobe.inventoryHistory.${id}`] = result.state.grantedAt;
      }
    }
    if (action === 'wear') {
      set['styleShuffle.previous'] = null;
      for (const [slot, id] of outfit) {
        filter[`wardrobe.inventory.${id}`] = { $gt: 0 };
        set[`wardrobe.equipped.${slot}`] = id;
        inc[`styleShuffle.equipCounts.${id}`] = 1;
      }
    }
    const updated = await UserModel.findOneAndUpdate(filter, {
      $set: set,
      ...(Object.keys(inc).length && { $inc: inc }),
      ...(grant && { $addToSet: { 'wardrobe.unseenItems': { $each: ids } } }),
    }, { new: true }).select('wardrobe.flies').lean<Account | null>();
    if (updated) {
      const balanceAfter = updated.wardrobe?.flies ?? 0;
      if (delta) await logFlyGrant({
        userId, dayKey: today, source: delta < 0 ? 'spend' : 'season',
        occurrenceKey: `${GALA.id}:${result.state.revision}`, amount: delta, balanceAfter,
        meta: { puzzle: GALA.id, action: action ?? 'expiry' },
      });
      if (grant || action === 'wear') await notifyUserChanged(userId,
        action === 'wear' ? { eventKind: 'wardrobe-equipped' } : undefined);
      return { puzzle: puzzleView(result.state, today, balanceAfter) };
    }
    const fresh = await puzzleAccount(userId);
    if (!fresh) throw new Error('Missing puzzle account');
    account = fresh;
  }
  return { conflict: true, puzzle: null };
}
