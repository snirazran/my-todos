import UserModel from '@/lib/models/User';
import TaskModel, { type TaskDoc } from '@/lib/models/Task';
import type { Destination } from '@/lib/models/NotificationVisit';
import { previousDayKey } from '@/lib/quests/streak';
import type { LoginStreakState } from '@/lib/streak/types';
import { dayCandidateFilter } from '@/lib/taskOccurrence';
import type { NotificationPrefs, UserDoc } from '@/lib/types/UserDoc';
import { comeBackNote, firstWeekNote, giftNote, helloNote, padSavedNote, type Note } from './frogVoice';
import { readyTasks } from './goals';
import { HOUR, localClock, type Clock } from './policy';

const DAY = 24 * HOUR;
const WINDOW = 90;
export const LAST_NOTE_DAY = 30;

export type Suggestion = {
  category: 'dailyHello' | 'streaks' | 'giftsWaiting';
  news?: boolean;
  note: Note;
  destination: Destination;
  writes?: Record<string, unknown>;
};

const halfHour = (minute: number) => Math.floor(minute / 30) * 30;

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY);
}

export function daysAway(prefs: Partial<NotificationPrefs>, visitedDay: string, { day, timezone }: Clock) {
  const active = prefs.lastActiveAt ? localClock(timezone, new Date(prefs.lastActiveAt)).day : '';
  const last = active > visitedDay ? active : visitedDay;
  return last ? Math.max(0, daysBetween(last, day)) : null;
}

export function usualMinute(tasks: Pick<TaskDoc, 'completedAtByDate'>[], { timezone, now }: Clock) {
  const first = new Map<string, number>();
  for (const task of tasks) {
    for (const at of Object.values(task.completedAtByDate ?? {})) {
      const when = new Date(at);
      if (!(now - +when < 28 * DAY)) continue;
      const { day, minute } = localClock(timezone, when);
      if (minute >= 240) first.set(day, Math.min(first.get(day) ?? minute, minute));
    }
  }
  if (first.size < 3) return null;
  const minutes = Array.from(first.values()).sort((a, b) => a - b);
  return halfHour(minutes[Math.floor((minutes.length - 1) / 2)]);
}

export async function learnHello(userId: string, prefs: NotificationPrefs, createdAt: Date | undefined, clock: Clock) {
  if (prefs.hello?.day === clock.day) return prefs.hello;
  const tasks = await TaskModel.find({ userId, completedAtByDate: { $exists: true } }, { completedAtByDate: 1 })
    .lean<TaskDoc[]>();
  const usual = usualMinute(tasks, clock);
  const joined = createdAt ? halfHour(localClock(clock.timezone, new Date(createdAt)).minute) : 540;
  const latest = (prefs.quietFrom ?? 21) * 60 - 60;
  const hello = {
    day: clock.day, learned: usual !== null,
    minute: Math.min(latest, usual === null ? Math.max(540, joined) : Math.max(420, usual)),
  };
  await UserModel.updateOne({ _id: userId }, { $set: { 'notificationPrefs.hello': hello } });
  return hello;
}

export function inHello(prefs: Partial<NotificationPrefs>, { minute }: Clock) {
  const start = prefs.hello?.minute;
  return start !== undefined && minute >= start && minute < start + WINDOW;
}

type GiftHolder = Pick<UserDoc, 'wardrobe' | 'quests' | 'notificationPrefs' | 'frogName'>;

export function waitingBoxes(user: Pick<UserDoc, 'wardrobe' | 'quests'>) {
  const boxes = Object.entries(user.wardrobe?.inventory ?? {})
    .flatMap(([id, count]) => id.startsWith('gift_box') ? Array<string>(Math.max(0, Math.floor(count))).fill(id) : []);
  const quests = user.quests as { leap?: { pendingJoin?: { giftIds?: string[] } } } | undefined;
  for (const id of quests?.leap?.pendingJoin?.giftIds ?? []) {
    const index = boxes.indexOf(id);
    if (index >= 0) boxes.splice(index, 1);
  }
  return boxes;
}

export function giftSuggestion(user: GiftHolder, { day }: Clock): Suggestion | null {
  const { giftNote: last, copyCursor } = user.notificationPrefs ?? {};
  const boxes = waitingBoxes(user);
  if (boxes.length <= (last?.boxes ?? 0) || (last && daysBetween(last.day, day) < 7)) return null;
  return {
    category: 'giftsWaiting', news: true, note: giftNote(user.frogName ?? '', copyCursor),
    destination: { type: 'gift_waiting', path: '/', gift: boxes[boxes.length - 1] },
    writes: { 'notificationPrefs.giftNote': { day, boxes: boxes.length } },
  };
}

async function firstTask(userId: string, clock: Clock) {
  const place = (task: TaskDoc) => task.orderOverrides?.[clock.day] ?? task.order ?? 0;
  const tasks = await TaskModel.find(dayCandidateFilter(userId, clock.day)).lean<TaskDoc[]>();
  return readyTasks(tasks, clock).filter(task => task.text?.trim()).sort((a, b) => place(a) - place(b))[0];
}

export async function helloSuggestions(user: UserDoc, clock: Clock, away: number, streak: LoginStreakState, train: boolean) {
  const { day, timezone, minute, now } = clock;
  const { frogName: name = '', notificationPrefs: prefs } = user;
  const cursors = prefs?.copyCursor;
  const list: Suggestion[] = [];
  const back = comeBackNote(name, away);
  if (back) list.push({ category: 'dailyHello', note: back, destination: { type: 'come_back', path: '/' } });
  if (away > 2) return list;

  const yesterday = previousDayKey(day);
  if (away === 2 && streak.count >= 2 && streak.lastDayKey === yesterday && streak.shieldedDayKeys.includes(yesterday)) {
    list.push({
      category: 'streaks', news: true, note: padSavedNote(name, streak.count, cursors),
      destination: { type: 'streak_saved', path: '/' },
    });
  }

  const age = user.createdAt ? daysBetween(localClock(timezone, new Date(user.createdAt)).day, day) + 1 : Infinity;
  const fits = age === 3 ? away === 1 : age === 4 ? train && !user.adventure : true;
  const early = fits ? firstWeekNote(name, age, minute < 720) : null;
  if (early) list.push({ category: 'dailyHello', note: early, destination: { type: 'first_week', path: '/' } });

  const gift = giftSuggestion(user, clock);
  if (gift) list.push(gift);

  const last = prefs?.helloSent;
  if (!early && !(last && last.ignored >= 3 && daysBetween(last.day, day) < 3)) {
    const task = prefs?.taskPreviews === false ? undefined : await firstTask(String(user._id), clock);
    list.push({
      category: 'dailyHello', note: helloNote(name, task?.text, cursors),
      destination: { type: 'daily_hello', path: '/', day, targets: task ? [{ id: task.id, date: day }] : [] },
      writes: { 'notificationPrefs.helloSent': { day, at: new Date(now), ignored: (last?.ignored ?? 0) + 1 } },
    });
  }
  return list;
}
