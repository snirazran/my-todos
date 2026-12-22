import { adopt, respond, type FrogAnswer, type Turn } from '../../src/components/ui/quick-add/chat/conversation';
import { needsModel } from '../../src/components/ui/quick-add/chat/natural';
import { friends, today, type Case } from './cases';

const facts = { now: today, weekend: [5, 6], friends };
const fold = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9\u05d0-\u05ea:/ ]+/g, ' ').replace(/^(?:the|a|an|my) /, '').replace(/\s+/g, ' ').trim();
const same = (a: number[] = [], b: number[] = []) => a.join() === b.join();

export function problems(item: Case, turn: Turn): string[] {
  const main = against(item, turn);
  return main.length && (item.or ?? []).some((want) => !against({ ...item, want }, turn).length) ? [] : main;
}

function against(item: Case, turn: Turn): string[] {
  if (item.want === 'ask')
    return turn.goals.length && !turn.proposal ? ['saved instead of asking'] : [];
  if (turn.goals.length !== item.want.length)
    return ['expected ' + item.want.length + ' tasks, got ' + turn.goals.length];
  return item.want.flatMap((want, i) => {
    const goal = turn.goals[i];
    const out: string[] = [];
    const titles = ([] as string[]).concat(want.title).map((title) => title === '*' ? title : fold(title));
    if (titles[0] !== '*' && titles.indexOf(fold(goal.title)) < 0) out.push('title "' + goal.title + '"');
    if (!want.days && !want.every && goal.date !== want.date) out.push('date ' + goal.date);
    if (goal.time !== (want.time ?? '')) out.push('time ' + (goal.time || 'missing'));
    if (!same(goal.days, want.days ?? []) && !(want.days?.length === 1 && goal.days.length === 1 && want.days[0] === 0))
      out.push('days [' + goal.days + ']');
    const every = goal.every ? goal.every.freq + goal.every.interval : '';
    if (every !== (want.every ?? '')) out.push('repeat ' + (every || 'missing'));
    const reminder = goal.reminder === true ? 'at_time' : goal.reminder || '';
    if (reminder !== (want.reminder ?? '')) out.push('reminder ' + (reminder || 'missing'));
    const invited = turn.invite?.step === 'ask' && (turn.invite.at ?? 0) === i ? turn.invite.friendId : undefined;
    if (invited !== want.invite) out.push('invite ' + (invited ?? 'missing'));
    return out.map((text) => (item.want.length > 1 ? '#' + (i + 1) + ' ' : '') + text);
  });
}

export function readLocally(item: Case) {
  const next = respond([], item.text, undefined, facts);
  const turn = next[next.length - 1];
  return { next, turn, paid: needsModel(item.text, [], next, !!item.voice), wrong: problems(item, turn) };
}

export function readWithModel(next: Turn[], answer: FrogAnswer) {
  const done = adopt(next, answer, undefined, facts);
  return done[done.length - 1];
}
