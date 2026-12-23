import type { FlyBoard, FlyPlayer, FlyRung } from './flyChallenge';
import type { FrogIndices } from './friends/indices';

const CROWD = 20;
const TIERS = [50, 25, 10, 5, 1];

export type Target = {
  score: number;
  kind: 'friend' | 'player' | 'tier' | 'best' | 'record' | 'lead';
  text: string;
  flag: string;
  passed: string;
  indices?: FrogIndices;
};

export const placeOf = (ladder: FlyRung[], score: number) =>
  1 + ladder.reduce((sum, rung) => sum + (rung.score > score ? rung.count : 0), 0);

export const fieldSize = (ladder: FlyRung[]) => ladder.reduce((sum, rung) => sum + rung.count, 0);

export function beatenShare(ladder: FlyRung[], score: number) {
  const total = fieldSize(ladder);
  if (!total) return null;
  const beaten = ladder.reduce((sum, rung) => sum + (rung.score < score ? rung.count : 0), 0);
  return Math.floor(100 * beaten / total);
}

export function raceTargets(board: FlyBoard | undefined, dayBest: number, allTime: number, rival: number): Target[] {
  const targets: Target[] = [];
  const friends = board?.friends?.filter(friend => !friend.me && friend.score !== null) ?? [];
  for (const friend of friends) {
    targets.push({
      score: friend.score!, kind: 'friend', text: 'to pass ' + friend.name, flag: 'Pass ' + friend.name, passed: 'Passed ' + friend.name + '!',
      indices: friend.indices,
    });
  }
  const ladder = board?.ladder ?? [];
  const total = fieldSize(ladder);
  const named = new Set(friends.map(friend => friend.name));
  if (total >= CROWD) {
    for (const tier of TIERS) {
      const seats = Math.floor((total + 1) * tier / 100);
      let score = -1;
      for (const rung of ladder) if (placeOf(ladder, rung.score) > seats) score = Math.max(score, rung.score);
      if (seats < 1 || score < 0) continue;
      targets.push({ score, kind: 'tier', text: 'for the top ' + tier + '%', flag: 'Top ' + tier + '%', passed: 'Top ' + tier + '% today!' });
    }
  }
  const top = ladder.slice(total >= CROWD ? -3 : -10);
  for (const rung of top) {
    if (rung === ladder.at(-1)) {
      targets.push({ score: rung.score, kind: 'lead', text: 'to take first place', flag: '1st place', passed: 'First place!', indices: rung.indices });
    } else if (!named.has(rung.name)) {
      targets.push({ score: rung.score, kind: 'player', text: 'to pass ' + rung.name, flag: 'Pass ' + rung.name, passed: 'Passed ' + rung.name + '!', indices: rung.indices });
    }
  }
  if (rival) targets.push({ score: rival, kind: 'friend', text: 'to beat your friend', flag: 'Beat your friend', passed: 'Challenge beaten!' });
  if (allTime > dayBest) targets.push({ score: allTime, kind: 'record', text: 'for a new record', flag: 'Your record', passed: 'New record!' });
  if (dayBest) targets.push({ score: dayBest, kind: 'best', text: 'to beat your best', flag: 'Your best', passed: allTime > dayBest ? 'New best today!' : 'New record!' });
  const weight = { best: 0, tier: 1, player: 2, record: 3, lead: 4, friend: 5 };
  const strongest = new Map<number, Target>();
  for (const target of targets) {
    const held = strongest.get(target.score);
    if (!held || weight[target.kind] > weight[held.kind]) strongest.set(target.score, target);
  }
  return Array.from(strongest.values()).sort((a, b) => a.score - b.score);
}

export const rankText = (rank: number) => '#' + rank.toLocaleString('en-US');

const playedFriends = (board: FlyBoard | undefined) =>
  (board?.friends ?? []).filter((friend): friend is FlyPlayer & { score: number } => !friend.me && friend.score !== null);

export type RaceRow = { key: string; name: string; score: number; me: boolean; indices?: FrogIndices };

export function raceRows(board: FlyBoard | undefined, score: number, indices: FrogIndices | undefined) {
  const friends = playedFriends(board);
  const others: RaceRow[] = (friends.length ? friends : board?.ladder ?? [])
    .map((row, index) => ({ key: row.name + index, name: row.name, score: row.score, me: false, indices: row.indices }))
    .sort((a, b) => b.score - a.score);
  const above = others.filter(row => row.score > score), below = others.filter(row => row.score <= score);
  const me: RaceRow = { key: 'me', name: 'You', score, me: true, indices };
  const over = Math.min(above.length, Math.max(1, 3 - below.length));
  return {
    friends: friends.length > 0,
    rows: [...above.slice(above.length - over), me, ...below.slice(0, 3 - over)],
  };
}

export function pondCall(board: FlyBoard | undefined): { title: string; rival?: { indices?: FrogIndices } } {
  const best = board?.result?.score ?? 0;
  if (!playedFriends(board).length) return { title: best ? 'You got ' + best + ' today' : 'Set the score to beat' };
  const call = raceCall(board, best)!;
  return call.tone === 'lead' ? { title: 'You lead with ' + best } : { title: call.title, rival: call.rival };
}

export type RaceCall = { title: string; detail: string; tone: 'chase' | 'lead' | 'alert'; rival?: { name: string; score: number; indices?: FrogIndices } };

export function raceCall(board: FlyBoard | undefined, best: number): RaceCall | null {
  if (!board) return null;
  const friends = playedFriends(board);
  const more = (score: number) => (score + 1 - best) + ' more to ';
  if (friends.length && !best) {
    const top = friends.reduce((a, b) => b.score > a.score ? b : a);
    return { title: top.name + ' got ' + top.score + ' today', detail: 'Can you beat it?', tone: 'chase', rival: top };
  }
  if (friends.length) {
    const above = friends.filter(friend => friend.score >= best).sort((a, b) => a.score - b.score);
    const passed = above.find(friend => friend.passedYou && friend.score > best);
    if (passed) return { title: passed.name + ' passed you!', detail: more(passed.score) + 'pass them back', tone: 'alert', rival: passed };
    if (above.length) {
      const next = above[0], gap = next.score - best;
      return {
        title: gap ? next.name + ' is ' + gap + ' ahead of you' : 'You’re tied with ' + next.name,
        detail: more(next.score) + 'pass', tone: 'chase', rival: next,
      };
    }
    const second = friends.reduce((a, b) => b.score > a.score ? b : a);
    return { title: 'You’re ahead of all your friends', detail: second.name + ' is ' + (best - second.score) + ' behind', tone: 'lead', rival: second };
  }
  const leader = board.ladder.at(-1);
  if (!leader) return best ? null : { title: 'First place is open', detail: 'Be the first to play today', tone: 'chase' };
  const total = fieldSize(board.ladder);
  if (!best) {
    return {
      title: leader.name + ' leads with ' + leader.score, detail: total.toLocaleString('en-US') + (total === 1 ? ' player' : ' players') + ' today', tone: 'chase', rival: leader,
    };
  }
  if (best > leader.score) return { title: 'You’re in first place', detail: leader.name + ' is ' + (best - leader.score) + ' behind', tone: 'lead', rival: leader };
  const next = raceTargets(board, 0, 0, 0).find(target => target.score >= best)!;
  const goal = next.score + 1 - best + ' more ' + next.text;
  const share = beatenShare(board.ladder, best)!;
  const passed = total + 1 - placeOf(board.ladder, best - 1);
  if (share >= 50) return { title: 'Ahead of ' + share + '% of players', detail: goal, tone: 'chase', rival: leader };
  if (passed > 0) return { title: 'You passed ' + passed.toLocaleString('en-US') + (passed === 1 ? ' player' : ' players'), detail: goal, tone: 'chase', rival: leader };
  return { title: goal, detail: leader.name + ' leads with ' + leader.score, tone: 'chase', rival: leader };
}
