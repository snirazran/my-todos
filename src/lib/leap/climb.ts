import type { LeapBoardView } from './board';

const CLIMB_KEY = 'leap-climb';
const CHECK_GAP_MS = 10 * 60 * 1000;
const MIN_HOPS = 4;
const BIG_CLIMB = 5;
const PODIUM_CLIMB = 3;
const PODIUM = 3;

type ClimbRecord = { week: string; league: number; rank: number; checkedAt: number; shown: boolean };

function readClimb(userId: string): ClimbRecord | null {
  try {
    return JSON.parse(window.localStorage.getItem(`${CLIMB_KEY}:${userId}`) ?? 'null');
  } catch {
    return null;
  }
}

function writeClimb(userId: string, record: ClimbRecord) {
  try {
    window.localStorage.setItem(`${CLIMB_KEY}:${userId}`, JSON.stringify(record));
  } catch {
    return;
  }
}

export function climbCheckDue(userId: string, week: string, league: number, hops: number) {
  if (hops <= 0) return false;
  const record = readClimb(userId);
  if (!record || record.week !== week || record.league !== league) return true;
  return !record.shown && hops >= MIN_HOPS && Date.now() - record.checkedAt >= CHECK_GAP_MS;
}

export function isBigClimb(from: number, to: number) {
  const places = from - to;
  return places >= BIG_CLIMB || (to <= PODIUM && places >= PODIUM_CLIMB);
}

export function noteClimb(userId: string, board: LeapBoardView): number | null {
  const record = readClimb(userId);
  const fresh = !record || record.week !== board.weekKey || record.league !== board.league;
  const from = fresh ? board.myRank : Math.max(record.rank, board.myRank);
  writeClimb(userId, {
    week: board.weekKey, league: board.league, rank: from,
    checkedAt: Date.now(), shown: fresh ? false : record.shown,
  });
  if (fresh || record.shown || board.myHops < MIN_HOPS) return null;
  return isBigClimb(from, board.myRank) ? from : null;
}

export function markClimbShown(userId: string) {
  const record = readClimb(userId);
  if (record) writeClimb(userId, { ...record, shown: true });
}
