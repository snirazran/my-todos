import type { StoryEpisode } from '@/lib/adventure/story';
import type { RecapArt } from '@/lib/insights/rotation';

export const PUSH_VOICE_VARIANT = 'warm_wry_v1';

export type CopyCursors = Record<string, number>;
export type Copy = { title: string; body: string };
export type Note = Copy & { template: string; cursor?: number; bucket?: string };

export function frogTitle(name?: string | null) {
  return name?.trim() || 'Your frog';
}

function rotate(title: string, bucket: string, lines: string[], cursors?: CopyCursors): Note {
  const index = (cursors?.[bucket] ?? 0) % lines.length;
  return { title, body: lines[index], template: `${bucket}_${index}`, bucket, cursor: index + 1 };
}

export function streakNote(name: string, login: number, habits: number[], covered: boolean, cursors?: CopyCursors) {
  const title = frogTitle(name);
  if (habits.length) {
    const todo = habits.length === 1
      ? `One habit is on day ${habits[0]}. Finish it before midnight for day ${habits[0] + 1}.`
      : `Finish ${habits.length} habits before midnight to keep their streaks going.`;
    return { title, template: 'habit', body: login ? `${todo} A hello counts for our check-in.` : todo };
  }
  if (covered) return rotate(title, 'pad', [
    'Say hi before midnight to keep our streak going and save a Lily Pad.',
    'A visit tonight saves a Lily Pad. They’re excellent seats.',
  ], cursors);
  const next = login + 1;
  return rotate(title, 'visit', [
    `Say hi before midnight and it’s ${next} days together. I’ve been counting.`,
    `A visit before midnight makes it ${next} days. I keep a very small tally.`,
    `Pop in before midnight for day ${next}. I saved you a seat.`,
  ], cursors);
}

const trainLines: Record<string, [string, string]> = {
  'train-01': ['A heron took my window seat. I’ve been very clear with my eyes.', 'We passed a whole field of cows like that.'],
  'train-02': ['A snail checked my ticket. The beetle behind me sighed eleven times.', 'I nearly joined in.'],
  'train-03': ['A suitcase hummed under my seat. I hummed back.', 'Something inside changed key.'],
};

export function trainNote(name: string, episode: StoryEpisode, minutes: number): Note {
  const pair = trainLines[episode.id];
  if (!pair && minutes > 0) return {
    title: frogTitle(name), template: 'train_boost',
    body: `You got me home ${minutes} minutes early. Want the train news?`,
  };
  return {
    title: frogTitle(name), template: episode.id,
    body: pair?.[0] ?? `I’m back from the train. ${episode.teaser}`,
  };
}

export function storyContinuation(episode: StoryEpisode) {
  return trainLines[episode.id]?.[1] ?? episode.story;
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

const notes = {
  train: ['One more task and I’m on the train. Think I’ll get the window seat?',
    'One more task gets me on the train. I packed two biscuits for the journey.'],
  gift: ['One more task unlocks our weekly gift. I’ve picked a spot for the ribbon.',
    'One more task earns the weekly gift. I can handle the unwrapping.'],
  game: ['Today’s Fly Catch is ready. I’ve been practicing with a raisin.',
    'Today’s Fly Catch is ready. My tongue and I have a plan.'],
};

export function companionNote(name: string, kind: keyof typeof notes, cursors?: CopyCursors) {
  return rotate(frogTitle(name), kind, notes[kind], cursors);
}

export function taskNote(tasks: { text: string; start: number; offset: number }[], now: number, timezone: string, preview: boolean, cursors?: CopyCursors): Note {
  if (tasks.length > 1) return {
    title: `${tasks.length} reminders for now`, body: 'I put them together. Tap to see the list.', template: 'group',
  };
  const { text, start, offset } = tasks[0];
  const title = (preview && Array.from(text.trim()).slice(0, 90).join('')) || 'Task reminder';
  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone, hour: 'numeric', minute: '2-digit',
  }).format(start).replace(':00', '').toLowerCase();
  const left = Math.ceil((start - now) / 60000);
  if (offset < 0) return { title, body: `Checking in about your ${time} task. How did it go?`, template: 'followup' };
  const line = left > 0
    ? `Starts at ${time}, in ${left} minute${left === 1 ? '' : 's'}.`
    : `You planned this for ${time}.`;
  return rotate(title, 'alarm', [line, `${line} I checked twice.`, `${line} Right here with you.`], cursors);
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
  return options.length > 1 ? rotate(title(name), kind, options, cursors)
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
