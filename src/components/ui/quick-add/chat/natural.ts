import type { Goal, Turn } from './conversation';
import type { Reminder } from '@/lib/chatReminder';

const leadTimes: Partial<Record<string, Reminder>> = {
  '5': '5m', five: '5m', חמש: '5m',
  '10': '10m', ten: '10m', עשר: '10m',
  '15': '15m', fifteen: '15m', 'חמש עשרה': '15m',
  '30': '30m', thirty: '30m', שלושים: '30m',
  '60': '1h', sixty: '1h',
};

// Use the same phrasing cleanup with and without an advance reminder.
export function taskPhrase(text: string) {
  return text
    .replace(/^(?:hey[,! ]+)?(?:(?:can|could|would) you )?(?:please )?(?:put|add) (?:a |an )?(.+?) (?:on|to) my (?:to[- ]?do )?list\b/i, '$1')
    .replace(/^(?:hey[,! ]+)?i(?: have(?: got)?|['’]ve got) (?:a |an )?(?=.+(?:\b(?:today|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\bat \d))(?!to\b)/i, '');
}

export const removeReminder = /\b(?:don['’]t|do not|never) (?:remind|notify|ping) me\b|\b(?:without|remove|cancel|delete|no) (?:the |a |my )?(?:reminder|alert|notification)\b|בלי תזכורת/i;

// A request for a reminder belongs to the preceding action, even when the
// speaker starts it with the same "I want" they use for a new task.
export function normalizeReminderRequest(text: string) {
  return text.replace(
    /(^|[\s,.!?]+)ו?(?:(?:אני )?(?:אשמח|רוצה) (?:אם )?)?(?:ש?תזכירי?|שהוא יזכיר|שהיא תזכיר) לי(?=\s|[.,!?]|$)/g,
    (_, before: string) => (before ? ' ' : '') + 'תזכיר לי',
  );
}

// Also runs offline. Only strip a timing phrase if it describes a notification.
export function leadTime(text: string) {
  text = normalizeReminderRequest(text);
  const after = /(?:^|\s)(?:(?:חצי שעה|(?:30|שלושים) דקות) אחרי(?: כן)?|(?:half (?:an? )?hour|(?:30|thirty) minutes?) after(?:wards)?)(?=$|[\s.,!?])/i.exec(text);
  const match = after ?? /(?:^|\s)(?:(\d+|five|ten|fifteen|thirty|sixty)\s*(?:minutes?|mins?|m)|((?:a )?quarter(?: of)? (?:an? )?hour|half (?:an? )?hour|(?:1|an?|one) hour))\s+(?:before(?:hand)?|early|in advance)\b|(?:^|\s)(?:(\d+|חמש עשרה|חמש|עשר|שלושים)\s*דקות|((?:רבע |חצי )?שעה))\s+לפני/i.exec(text);
  if (!match || !/remind|notif|heads[- ]up|alert|ping me|תזכיר|תזכורת|התראה/i.test(text)) return;
  if (removeReminder.test(text)) return;
  const phrase = (match[2] || match[4] || '').toLowerCase();
  const offset: Reminder | undefined = after ? 'after_30m' : phrase
    ? /quarter|רבע/.test(phrase) ? '15m' : /half|חצי/.test(phrase) ? '30m' : '1h'
    : leadTimes[(match[1] || match[3]).toLowerCase()];
  const body = text
    .replace(match[0], ' ')
    .replace(/(?:^|\s|[,.;])(?:and\s+)?(?:(?:can|could|would) you\s+)?(?:please\s+)?(?:give me a heads[- ]up|remind me|notify me|ping me|send me a reminder|with (?:a )?reminder|ו?תזכירי? לי|עם תזכורת)(?:\s+(?:like|about|around))?(?:\s+(?:that|it|this)(?:\s+(?:starts|begins))?)?(?=\s|[?.!,]|$)/i, ' ')
    .replace(/^(?:(?:oh|actually)[,\s]+)?(?:and |also )?(?:please )?(?:that|it|this|me|actually)?[?.!,\s]*$/i, '')
    .replace(/^[\s,.:]+|[\s.,;!?]+$/g, '').replace(/\s+/g, ' ');
  const task = taskPhrase(body)
    .replace(/^(?:the |to )/i, '')
    .replace(/^ה(?=פגישה|תור)/, '');
  return { offset, body: task, phrase: match[0].trim() };
}

export function fitTitle(goal: Goal): Goal {
  if (goal.title.length <= 100) return goal;
  const full = goal.title;
  const prefix = full.slice(0, 99).replace(/[\uD800-\uDBFF]$/, '');
  const cut = prefix.lastIndexOf(' ');
  return {
    ...goal,
    title: (cut > 55 ? prefix.slice(0, cut) : prefix).trimEnd() + '…',
    notes: [goal.notes, full].filter(Boolean).join('\n').slice(0, 3000),
  };
}

export function editTarget(history: Turn[], now = Date.now()) {
  for (let i = history.length - 1; i >= Math.max(history.length - 3, 0); i--) {
    const item = history[i];
    if (now - item.at > 30 * 60 * 1000) break;
    if (!item.goals.length) continue;
    if (item.batchId && !item.proposal && item.goals.length === 1 && item.goals[0].id)
      return item;
    break;
  }
}

// Require a literal title and a complete, explicit date/time suffix. Don't
// assume a successful local parse accounts for all the words in a message.
function explicitSchedule(text: string, goal: Goal) {
  const title = goal.title.toLowerCase();
  const input = text.toLowerCase().replace(/[.!]$/, '');
  if (!title || title.split(/\s+/).length > 4 || !input.startsWith(title + ' ')) return false;
  if (/[?!,;]|\b(i|my|we|please|and|or|remind|alert|before|after|can|could|would|actually|instead|move|that|it|later|every|need|should|delete|cancel|remove|done|change|not|don't)\b/.test(title)) return false;
  const rest = input.slice(title.length + 1);
  const match = /^(?:(today|tomorrow)(?: |$))?(?:at (\d{1,2}(?::\d\d)?\s*[ap]m|\d\d:\d\d|noon|midnight))?$/.exec(rest);
  return !!match && !!match[2] === !!goal.time && !goal.days.length;
}

export function needsModel(text: string, history: Turn[], next: Turn[], voice = false) {
  const turn = next[next.length - 1];
  const last = history[history.length - 1];
  if (turn.tooMany || turn.offsetChoice || turn.invite || next.length <= history.length || last?.choices?.includes(text)) return false;
  if (last?.pending && turn.at - last.at < 30 * 60 * 1000) return true;
  if (turn.goals.length > 10 || (!voice && text.includes('\n'))) return false;
  if (last?.pendingOffset && turn.updated && turn.goals[0]?.reminder === last.pendingOffset)
    return false;
  if (last?.clarification && !turn.unsure && (turn.goals.length || turn.needs)) return false;
  // Keep app-specific controls and the richer local recurrence rules intact.
  if (turn.goals.some((g) => g.every) && !turn.unsure && !turn.updated) return false;
  if (turn.updated && /\b(?:every|weekly|daily|weekdays|weekends|repeat|too|as well)\b/i.test(text) && !leadTime(text)) return false;
  // Prefer the model for dictated requests and conversational lists.
  if (voice || turn.reviewSchedule || (turn.goals.length > 1 && !turn.proposal)) return true;
  if (!turn.unsure && turn.updated && turn.goals.length === 1 && turn.previous?.id &&
      turn.goals[0].id === turn.previous.id && turn.goals[0].title === turn.previous.title) {
    if (/^(?:actually[, ]+)?(?:make|move|change|set) (?:that|it) (?:to |at )?(?:\d{1,2}(?::\d\d)?\s*[ap]m|\d\d:\d\d|noon|midnight)(?: instead)?[.!]?$/i.test(text) ||
        /^(no reminder|don['’]t remind me|remove the reminder|בלי תזכורת)[.!]?$/i.test(text) ||
        leadTime(text)?.body === '') return false;
  }
  if (turn.unsure || turn.updated || text.length > 100 || leadTime(text)) return true;
  if (turn.askingAbout || turn.needs || last?.proposal || last?.askingAbout) return false;
  if (turn.goals.length === 0 && !turn.proposal && !/\b(remind|alert|notify|heads up|actually|instead|move|reschedule)\b/i.test(text)) return false;
  // Fast path for short literal titles only. A confident local parse alone
  // doesn't establish that the original intent was captured.
  const goal = turn.goals[0];
  if (turn.goals.length === 1 && !turn.proposal && explicitSchedule(text, goal)) return false;
  return !(turn.goals.length === 1 && !turn.proposal && !goal.time && !goal.days.length &&
    goal.title.toLowerCase() === text.toLowerCase() && text.split(/\s+/).length <= 4 &&
    !/[?!,;]|\b(i|my|let's|we|and|remind|alert|before|after|can|could|would|actually|instead|move|that|it|later|tomorrow|tonight|every|need|should|delete|cancel|remove|done|change)\b|תזכיר|לפני|בעצם|מחר|אני/i.test(text));
}
