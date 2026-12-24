import type { StoryEpisode } from '@/lib/adventure/story';
import type { FrogEmote } from '@/lib/frogEmotes';
import type { RecapArt } from '@/lib/insights/rotation';

export const PUSH_VOICE_VARIANT = 'small_friend_v1';

export type CopyCursors = Record<string, number>;
export type Copy = { title: string; body: string };
export type FrogAskKind = 'whistle' | 'water' | 'pace';
export type Reply = { text: string; emote?: FrogEmote; ask?: FrogAskKind };
export type Note = Copy & { template: string; cursor?: number; bucket?: string; reply?: Reply };
type Line = [body: string, reply?: string, emote?: FrogEmote];

export const WEEK_PARTY_LINE = '*blows out the cracker*\nHappy one week!';

export function frogTitle(name?: string | null) {
  return name?.trim() || 'Your frog';
}

function clip(text: string, max: number) {
  const chars = Array.from(text.replace(/\s+/g, ' ').trim());
  return chars.length > max ? chars.slice(0, max - 1).join('').trimEnd() + '…' : chars.join('');
}

const quoted = (text: string) => `“${clip(text, 42)}”`;

function rotate(title: string, bucket: string, lines: Line[], cursors?: CopyCursors): Note {
  const index = (cursors?.[bucket] ?? 0) % lines.length;
  const [body, text, emote] = lines[index];
  return { title, body, template: `${bucket}_${index}`, bucket, cursor: index + 1, ...(text && { reply: { text, emote } }) };
}

function single(name: string, template: string, [body, text, emote]: Line, ask?: FrogAskKind): Note {
  return { title: frogTitle(name), body, template, reply: { text: text ?? '', emote, ask } };
}

export function helloNote(name: string, task?: string | null, cursors?: CopyCursors) {
  const title = frogTitle(name);
  if (!task) return rotate(title, 'hello', [
    ['What’s our one thing today? Small counts. I’m small.', 'Small thing?\nI measured. We both qualify.', 'hop'],
    ['I’m all ears. I had to look up where mine are. What’s first?', 'Found them. Behind the eyes.\nGo ahead.', 'surprised'],
    ['I made a plan for us. Step one is asking you.', 'Step two is also asking you.\nI didn’t get very far.', 'question'],
    ['I saved you the dry half of the lily pad. Pick something tiny with me?', '*scoots over*\nDry half’s yours.', 'love'],
    ['I did one whole stretch. I’m taking ideas for a second thing.', 'That stretch took a lot out of me.\nYou pick.', 'sweat'],
  ], cursors);
  const t = quoted(task);
  return rotate(title, 'hello_task', [
    [`${t} is up first. I’ve stretched one leg. Meet me there?`, 'Leg one is ready.\nLeg two is on its way.', 'hop'],
    [`I could eat. ${t} smells like a fly to me.`, '*sniffs*\nYep. There’s a fly in that one.', 'question'],
    [`I practiced ${t} without you. I was terrible. Show me?`, 'I’m taking notes.\nI forgot a pencil.', 'love'],
    [`I put ${t} at the top of my list. It’s the whole list.`, 'Here’s my list.\nStill just the one.', 'hop'],
    [`I told a beetle about ${t}. He’d love to see it in person.`, 'The beetle says hi.\nHe’s shy, so I do the talking.', 'loveShy'],
    [`${t} and I had a staring contest. I blinked. Your turn?`, 'Rematch.\nI brought backup.', 'surprised'],
  ], cursors);
}

export function firstWeekNote(name: string, day: number, morning: boolean): Note | null {
  if (day === 2) return single(name, 'first_week_2', [
    `First ${morning ? 'morning' : 'day'} at your place. I’ve sat on everything. What’s our one thing today?`,
    'I’ve ranked all the seats.\nNext to you is first.', 'love']);
  if (day === 3) return single(name, 'first_week_3', [
    'Two days makes it a thing. We have a thing now.',
    'We have a thing!\nI’ve told everyone. Both of them.', 'celebrate']);
  if (day === 4) return single(name, 'first_week_4', [
    'There’s a train at the pond. Three tasks gets me a seat.',
    'Three tasks and I’m aboard.\nI’ve packed one biscuit.', 'hop']);
  if (day === 6) return single(name, 'first_week_6', [
    'Tomorrow we’re a whole week old. I’m planning a very small party.',
    'The guest list is done.\nIt’s you.', 'loveShy']);
  if (day === 7) return single(name, 'first_week_7', [
    'It’s party day. We’re one week old. The cake is a cracker.', WEEK_PARTY_LINE, 'tada']);
  return null;
}

export function comeBackNote(name: string, away: number): Note | null {
  if (away === 3) return single(name, 'come_back_3',
    ['I learned to whistle. It’s mostly air. Want to hear it?', 'Okay. Ready?\nI’ve been practicing on a duck.'], 'whistle');
  if (away === 7) return single(name, 'come_back_7',
    ['One glass of water counts. I asked around.', 'One glass of water.\nI’ll count it. Twice if you like.'], 'water');
  if (away === 14) return single(name, 'come_back_14',
    ['I can write less. Weekly, only big news, or not at all?', 'How often should I write?\nI won’t take it personally.'], 'pace');
  if (away === 30) return single(name, 'come_back_30',
    ['I’ll keep quiet for now. Your seat on the lily pad stays yours.', 'There you are!\nSame seat. Still dry.', 'loveBurst']);
  return null;
}

export function padSavedNote(name: string, count: number, cursors?: CopyCursors) {
  return rotate(frogTitle(name), 'pad_saved', [
    [`You were out yesterday, so I sat on a Lily Pad for us. Still day ${count}.`, 'The pad held.\nOnly my bottom got wet.', 'love'],
    [`A Lily Pad covered yesterday. We’re still on day ${count}. I guarded it all night. Mostly.`, 'Safe and sound.\nI napped on it a little.', 'loveShy'],
  ], cursors);
}

export function giftNote(name: string, cursors?: CopyCursors) {
  return rotate(frogTitle(name), 'gift_waiting', [
    ['There’s a box here with your name on it. I’ve only sniffed it.'],
    ['Your gift is still wrapped. I’ve been sitting next to it, very casually.'],
    ['There’s a gift for us by the door. I’m being very brave about the ribbon.'],
  ], cursors);
}

type Streak = {
  login: number;
  habit?: { text: string; count: number };
  covered: boolean;
  near?: { kind: 'train' | 'gift'; text: string };
};

export function streakNote(name: string, { login, habit, covered, near }: Streak, preview: boolean, cursors?: CopyCursors) {
  const title = frogTitle(name);
  const next = login + 1;
  if (habit) {
    const day = habit.count + 1;
    const task = preview ? quoted(habit.text) : 'a habit';
    const Task = preview ? task : 'A habit';
    if (near?.kind === 'gift') return rotate(title, 'habit_gift', [
      [`Day ${day} of ${task} also earns our weekly gift. I call holding the ribbon.`, 'I’ve got the ribbon.\nIt’s mostly got me.', 'hop'],
    ], cursors);
    if (near?.kind === 'train') return rotate(title, 'habit_train', [
      [`Day ${day} of ${task} puts me on the train. I packed two biscuits.`, 'Ticket, biscuit, other biscuit.\nI’m ready.', 'hop'],
    ], cursors);
    return rotate(title, 'habit', [
      [`${Task} hits day ${day} tonight. I drew it a candle. It’s a cattail.`, 'Here’s the candle.\nPlease don’t light it.', 'love'],
      [`Day ${day} of ${task} is still open. I’m holding the door. With my foot.`, 'You’re here!\nI can have my foot back.', 'celebrate'],
      [`I cheered for day ${day} of ${task} a bit early. Help me look right?`, 'I’ll cheer again.\nOn time, this time.', 'love'],
    ], cursors);
  }
  if (near) return rotate(title, 'visit_gift', [
    [`Tonight makes ${next} days, and ${preview ? quoted(near.text) : 'one task'} earns our weekly gift. I call the ribbon.`,
      `Day ${next}! I’ve got the ribbon.\nIt’s mostly got me.`, 'celebrate'],
  ], cursors);
  if (covered) return rotate(title, 'pad', [
    [`Day ${next} is one hello away, and we keep our Lily Pad. It’s my good chair.`, `Day ${next}, and the chair stays.\n*sits*`, 'celebrate'],
    [`Stop by tonight and our Lily Pad stays dry. So do I. Day ${next}!`, `Day ${next}!\nEverybody’s dry.`, 'celebrate'],
  ], cursors);
  return rotate(title, 'visit', [
    [`Tonight makes ${next} days. I made us a crown. It’s a bottle cap. Come see.`, `*puts on the bottle cap*\n${next} days. It fits one of us.`, 'celebrate'],
    [`Day ${next} is one hello away. I’ve practiced my half.`, `Hello!\nThat was my half. Day ${next}!`, 'celebrate'],
    [`I’m carving day ${next} into a log. I could use an audience.`, `Day ${next}. All carved.\nIt looks like a worm.`, 'celebrate'],
  ], cursors);
}

export function trainNote(name: string, episode: StoryEpisode): Note {
  return { title: frogTitle(name), template: episode.id, body: `${episode.story} ${episode.question}` };
}

const recapLines: Record<RecapArt['name'], string> = {
  astronaut: 'I took a little trip around the moon. Your weekly recap just landed.',
  skater: 'Your weekly recap is ready. I rolled out the red carpet. Then I skated on it.',
  baker: 'Your weekly recap is ready. I flipped a pancake in your honor.',
  guitar: 'Last week’s highlights are ready. I wrote you a song. It has one chord.',
  kayak: 'I paddled over with your weekly recap. Saved you the dry seat.',
  dj: 'I mixed last week’s highlights. You’re on every track.',
  hiker: 'Your weekly recap is ready. Come see the view from up here.',
  reader: 'I saved your place. Last week’s chapter is ready to read.',
  bicycle: 'Special delivery! Your weekly recap is in my basket, right by the flowers.',
  sailboat: 'Your weekly recap just sailed in. I’m waving from the little boat.',
  airplane: 'I folded your weekly recap into a plane. Catch!',
  painter: 'Your weekly recap is ready. I got paint on all four feet.',
  gardener: 'Last week’s highlights just sprouted. I’ve been checking every morning.',
  laptop: 'I typed up your weekly recap. Tiny keyboard. Very proud frog.',
  rain: 'I kept your weekly recap dry. There’s room under my umbrella.',
  pilot: 'Your weekly recap is cleared for takeoff. I can almost reach the pedals.',
  snorkel: 'I went diving for last week’s highlights. Found them. Also a spoon.',
  wizard: 'Your weekly recap is ready. The wand helped. You did the work.',
  snowboard: 'I brought your weekly recap down the mountain. Only fell over twice.',
  camera: 'Last week’s highlights just developed. I got your good side.',
  pottery: 'I made you a little bowl for last week’s wins. Come see what’s inside.',
  tennis: 'Your weekly recap is ready. I’m serving it underhand. Short arms.',
  popcorn: 'Your weekly recap is ready. I brought popcorn. And one emergency fly.',
  train: 'Your weekly recap just pulled in. I saved you the window seat.',
  float: 'Your weekly recap is ready. Hop in. The flamingo can fit us both.',
  meditation: 'I found a quiet spot to look back at our week. Your recap is ready.',
  kite: 'Last week’s highlights are ready. Look up! I tied them to my kite.',
};

export function recapNote(name: string, cover: RecapArt): Note {
  return { title: frogTitle(name), body: recapLines[cover.name], template: 'recap_' + cover.name };
}

export function gameNote(name: string, cursors?: CopyCursors) {
  return rotate(frogTitle(name), 'game', [
    ['Today’s Thorn Hop is ready. I’ve been practicing on the furniture.'],
    ['Today’s Thorn Hop is ready. My legs and I have a plan.'],
  ], cursors);
}

export function taskNote(tasks: { text: string; start: number; offset: number }[], now: number, timezone: string, preview: boolean, cursors?: CopyCursors): Note {
  if (tasks.length > 1) {
    const [first, second] = tasks.map(task => clip(task.text, 32));
    const title = !preview || !first ? `${tasks.length} reminders for now`
      : tasks.length === 2 && second ? `${first} + ${second}` : `${first} + ${tasks.length - 1} more`;
    return { title, body: 'I put them together. One at a time is plenty.', template: 'group' };
  }
  const { text, start, offset } = tasks[0];
  const title = (preview && clip(text, 90)) || 'Task reminder';
  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone, hour: 'numeric', minute: '2-digit',
  }).format(start).replace(':00', '').toLowerCase();
  const left = Math.ceil((start - now) / 60000);
  if (offset < 0) return { title, body: `You had this at ${time}. How did it go? I’ll believe anything.`, template: 'followup' };
  const line = left > 0
    ? `Starts at ${time}, in ${left} minute${left === 1 ? '' : 's'}.`
    : `You planned this for ${time}.`;
  return rotate(title, 'alarm', [
    [`${line} I’ll be brave if you will.`, 'Being brave now.\nI’m holding your sleeve.', 'love'],
    [`${line} I checked twice.`, 'Found it.\nI’ll sit with you for this one.', 'love'],
    [`${line} I’ve stretched. Both legs.`, 'Stretched and ready.\nYou do the doing.', 'hop'],
  ], cursors);
}

export function snoozeNote(note: Note): Note {
  const { title } = note;
  return { title, body: 'Ten minutes, as requested. I watched the clock. It watched back.', template: 'snooze' };
}

export function buddyNote(both: boolean): Note {
  return {
    title: 'Goal Buddies', template: both ? 'buddy_both' : 'buddy_done',
    body: both ? 'You both finished your shared task. A small bow seems appropriate.'
      : 'Your buddy finished today’s shared task.',
  };
}

export type SocialKind = 'friend_gift' | 'friend_sticker' | 'friend_thanks' | 'friend_request' | 'friend_accepted' |
  'buddy_invite' | 'buddy_accepted' | 'buddy_repeat_request' | 'buddy_repeat_approved';

const socialLines: Record<SocialKind, { title: (from: string) => string; lines: (from: string) => string[] }> = {
  friend_gift: { title: from => `A gift from ${from}`, lines: () => [
    'It’s wrapped and everything. I’ve only shaken it twice.',
    'There’s a ribbon on it. I’m being very brave about not pulling it.',
    'I put it on the good lily pad. Come see what’s inside.',
  ] },
  friend_sticker: { title: from => `A sticker from ${from}`, lines: () => [
    'I’m holding it by the edges. Come pick a spot for it.',
    'I looked at it for quite a while. It’s very good.',
    'I saved it a place right next to me.',
  ] },
  friend_thanks: { title: from => `A thank you from ${from}`, lines: () => [
    'Your gift was a hit. I’m taking a little of the credit.',
    'There’s a sticker in it for you. I had something in my eye. Pond water.',
  ] },
  friend_request: { title: () => 'New friend request', lines: () => ['Someone would like to share daily wins with you.'] },
  friend_accepted: { title: () => 'Friend request accepted', lines: () => ['You’re friends now. A very good day at the pond.'] },
  buddy_invite: { title: () => 'Goal Buddy invite', lines: from => [`${from} wants to share a task with you. I already scooted over.`] },
  buddy_accepted: { title: () => 'You’re Goal Buddies', lines: () => ['Your shared task is ready. I’ll cheer for both of you.'] },
  buddy_repeat_request: { title: () => 'New schedule proposed', lines: () => ['Your buddy suggested a change. The two of you get to decide.'] },
  buddy_repeat_approved: { title: () => 'Schedule updated', lines: () => ['Your buddy agreed. You’re on the new schedule together.'] },
};

export function socialNote(kind: SocialKind, from?: string | null, cursors?: CopyCursors): Note {
  const name = Array.from(from?.replace(/\s+/g, ' ').trim() || 'a friend').slice(0, 40).join('');
  const { title, lines } = socialLines[kind];
  const options = lines(name).map(line => line[0].toUpperCase() + line.slice(1));
  return options.length > 1 ? rotate(title(name), kind, options.map(body => [body]), cursors)
    : { title: title(name), body: options[0], template: kind };
}

export function pondMailNote(count: number): Note {
  return { title: 'You’ve got pond mail', template: 'pond_mail',
    body: `${count} things hopped in from your friends. I kept them all dry.` };
}

export function wishlistDealMessage(opts: { itemName: string; discountPercent: number; dealPrice: string; fullPrice: string }): Note {
  return { title: `${opts.itemName} is ${opts.discountPercent}% off`, template: 'deal',
    body: `From your wishlist. ${opts.dealPrice} flies today, down from ${opts.fullPrice}.` };
}

export function wishlistInShopMessage(opts: { itemName: string }): Note {
  return { title: `${opts.itemName} is in the shop`, template: 'wishlist', body: 'I spotted a familiar face from your wishlist.' };
}

type TimerPhase = 'focus' | 'break';
export type TimerPhaseEndType = 'timer_complete' | 'break_started' | 'break_complete';

export function timerPhaseEndMessage(phase: TimerPhase, autoStartBreak: boolean): Copy & { type: TimerPhaseEndType } {
  if (phase === 'break') return { type: 'break_complete', title: 'Break complete', body: 'Another round? I’ll be right here.' };
  return autoStartBreak
    ? { type: 'break_started', title: 'Focus complete', body: 'Your break has started. I’m stretching both legs at once.' }
    : { type: 'timer_complete', title: 'Focus complete', body: 'Ready for a break? I know a good rock.' };
}

export function timerFinishedAlert(phase: TimerPhase, fliesCaught: number): Copy {
  if (phase === 'focus' && fliesCaught > 0) return {
    title: 'Focus complete',
    body: `${fliesCaught} ${fliesCaught === 1 ? 'fly' : 'flies'} caught. Tap Done to collect.`,
  };
  const { title, body } = timerPhaseEndMessage(phase, false);
  return { title, body };
}
