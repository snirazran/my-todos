import { logFlyGrant } from '@/lib/economy/ledger';
import type { TaskDoc } from '@/lib/models/Task';
import UserModel, { type UserDoc } from '@/lib/models/User';
import { furnitureGrant, type UserRoom } from '@/lib/room/furnitureServer';
import { notifyUserChanged } from '@/lib/taskSync';
import { getZonedYMD } from '@/lib/utils';
import { advancePuzzle, emptyPuzzle, PUZZLE, puzzleView, type PuzzleAction } from './puzzle';
import { GALA_EVENT, pickPuzzleEvent, puzzleLook, type PuzzlePrize, type PuzzlePrizeView } from './puzzleEvent';
import { eventView, loadPuzzleEvents, resolvePrizes } from './puzzleEventServer';
import type { DailyQuestProgressView } from './types';

type Account = Pick<UserDoc, 'countdownGala' | 'wardrobe' | 'timezoneGuard'> & { room?: UserRoom };
type Request = {
  userId: string;
  timezone: string;
  user: Account;
  tasks?: TaskDoc[];
  quests?: DailyQuestProgressView[];
  action?: PuzzleAction;
  revision?: number;
};

const toGrant = (prize: PuzzlePrizeView): PuzzlePrize =>
  prize.kind === 'flies' ? { kind: prize.kind, amount: prize.amount } : { kind: prize.kind, id: prize.id, amount: prize.amount };

function wornPrizes(prizes: PuzzlePrizeView[]) {
  const look = puzzleLook(prizes);
  return prizes.flatMap((prize) =>
    prize.kind === 'item' && prize.slot !== 'container' && look[prize.slot] === prize.riveIndex ? [prize] : []);
}

export function puzzleAccount(userId: string) {
  return UserModel.findById(userId)
    .select('wardrobe.flies timezoneGuard room +countdownGala')
    .lean<Account | null>();
}

export async function syncPuzzle(request: Request) {
  const { userId, timezone, tasks, quests, action, revision } = request;
  let account = request.user;
  const now = new Date();
  const events = await loadPuzzleEvents();
  for (let retry = 0; retry < 4; retry++) {
    const stored = account.countdownGala ?? emptyPuzzle();
    const zone = account.timezoneGuard?.zone || timezone;
    const today = getZonedYMD(now, zone);
    const balance = account.wardrobe?.flies ?? 0;
    const event = pickPuzzleEvent(events, stored, today);
    if (!event) return { conflict: !!action, puzzle: null };
    const fresh = !!stored.start && event.id !== (stored.eventId ?? GALA_EVENT.id);
    const state = fresh ? { ...emptyPuzzle(), revision: stored.revision } : stored;
    const carried = fresh ? stored.duplicates.length * PUZZLE.refund : 0;
    const { prizes, ready: prizesReady } = await resolvePrizes(state.granted ?? event.prizes);
    const current = eventView(event, prizes);
    const view = puzzleView(state, today, balance, current);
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
    const result = advancePuzzle(state, {
      today, now: now.toISOString(), taskDone, questsDone, action, balance, prizesReady, event: current,
    });
    if (!result) return { conflict: true, puzzle: view };
    if (!result.changed) return { puzzle: state.dismissed ? null : view };
    const { grant } = result;
    const delta = result.delta + carried;
    const filter: Record<string, unknown> = {
      _id: userId,
      'countdownGala.revision': state.revision || { $exists: false },
    };
    const set: Record<string, unknown> = { countdownGala: result.state };
    const inc: Record<string, number> = {};
    const unseen: string[] = [];
    let won = 0;
    if (delta < 0) filter['wardrobe.flies'] = { $gte: -delta };
    if (grant) {
      result.state.granted = prizes.map(toGrant);
      const pieces: string[] = [];
      for (const prize of prizes) {
        if (prize.kind === 'flies') won += prize.amount;
        else if (prize.kind === 'furniture') pieces.push(...Array<string>(prize.amount).fill(prize.id));
        else {
          inc[`wardrobe.inventory.${prize.id}`] = prize.amount;
          set[`wardrobe.inventoryHistory.${prize.id}`] = result.state.grantedAt;
          unseen.push(prize.id);
        }
      }
      if (pieces.length) {
        const furniture = furnitureGrant(account.room, pieces, now);
        Object.assign(inc, furniture.inc);
        Object.assign(set, furniture.set);
      }
    }
    if (delta + won) inc['wardrobe.flies'] = delta + won;
    if (action === 'wear') {
      const worn = wornPrizes(prizes);
      if (!worn.length) return { conflict: true, puzzle: view };
      set['styleShuffle.previous'] = null;
      for (const { slot, id } of worn) {
        filter[`wardrobe.inventory.${id}`] = { $gt: 0 };
        set[`wardrobe.equipped.${slot}`] = id;
        inc[`styleShuffle.equipCounts.${id}`] = 1;
      }
    }
    const updated = await UserModel.findOneAndUpdate(filter, {
      $set: set,
      ...(Object.keys(inc).length && { $inc: inc }),
      ...(unseen.length && { $addToSet: { 'wardrobe.unseenItems': { $each: unseen } } }),
    }, { new: true }).select('wardrobe.flies').lean<Account | null>();
    if (updated) {
      const balanceAfter = updated.wardrobe?.flies ?? 0;
      const log = (amount: number, action: string, balanceAfter: number) => logFlyGrant({
        userId, dayKey: today, source: amount < 0 ? 'spend' : 'season',
        occurrenceKey: `${event.id}:${result.state.revision}${action === 'prize' ? ':prize' : ''}`, amount, balanceAfter,
        meta: { puzzle: event.id, action },
      });
      if (delta) await log(delta, action ?? 'expiry', balanceAfter - won);
      if (won) await log(won, 'prize', balanceAfter);
      if (grant || action === 'wear') await notifyUserChanged(userId,
        action === 'wear' ? { eventKind: 'wardrobe-equipped' } : undefined);
      return { puzzle: puzzleView(result.state, today, balanceAfter, current) };
    }
    const latest = await puzzleAccount(userId);
    if (!latest) throw new Error('Missing puzzle account');
    account = latest;
  }
  return { conflict: true, puzzle: null };
}
