import type { IconName } from '@/components/ui/Icon';
import type { ItemDef } from '@/lib/skins/catalog';
import type { PreviewPrize } from './rewards';

export const PLUS_SOURCES = [
  'quests', 'tasks', 'friends', 'streak', 'shop', 'packs', 'season', 'leap', 'sale', 'refresh', 'reroll', 'specials', 'stickers',
] as const;
export type PlusSource = (typeof PLUS_SOURCES)[number];
export type PlusUse = { source: PlusSource; times: number; flies: number };
export type EarnedPrize = Pick<ItemDef, 'id' | 'name' | 'slot' | 'riveIndex' | 'rarity'>;
export type PlusStory = {
  days: number;
  goals: number;
  flies: number;
  prizeCount: number;
  prizes: EarnedPrize[];
  saved: number;
  uses: PlusUse[];
};
export type StoryMoment = 'active' | 'ended' | 'trial';

export type Chapter =
  | { id: 'open' }
  | { id: 'flies'; amount: number; goals: number; top?: PlusSource; monthly: number }
  | { id: 'goals'; goals: number }
  | { id: 'prizes'; count: number; items: EarnedPrize[] }
  | { id: 'look'; outfits: EarnedPrize[] }
  | { id: 'favorite'; uses: PlusUse[] }
  | { id: 'next'; prize: PreviewPrize }
  | { id: 'bye' }
  | { id: 'gift' }
  | { id: 'perks' }
  | { id: 'guest' };
export type ChapterId = Chapter['id'];

export const SOURCE_WORDS: Record<PlusSource, { icon: IconName; label: string; from: string; loved: string }> = {
  quests: { icon: 'quests', label: 'Double quests', from: 'double quests', loved: 'You loved double quests' },
  tasks: { icon: 'planner', label: 'Extra goals', from: 'extra goals', loved: 'You couldn’t stop finishing goals' },
  friends: { icon: 'buddyUp', label: 'Friend flies', from: 'your friends’ pond', loved: 'You loved your friends’ pond' },
  streak: { icon: 'dayOff', label: 'Streak', from: 'your streak', loved: 'Your streak paid double' },
  shop: { icon: 'store', label: 'Daily catch', from: 'your daily catch', loved: 'You loved the daily catch' },
  packs: { icon: 'closetPacks', label: 'Double packs', from: 'packs', loved: 'You loved double packs' },
  season: { icon: 'seasonPass', label: 'Season', from: 'your season', loved: 'You loved season prizes' },
  leap: { icon: 'leap', label: 'Leap gifts', from: 'Leap', loved: 'You loved Leap gifts' },
  sale: { icon: 'discount', label: 'Daily sale', from: 'the sale', loved: 'You know a good deal' },
  refresh: { icon: 'shuffle', label: 'Fresh picks', from: 'the shop', loved: 'You loved fresh shop picks' },
  reroll: { icon: 'trade', label: 'Free rerolls', from: 'trades', loved: 'You loved free rerolls' },
  specials: { icon: 'store', label: 'Specials', from: 'the shop', loved: 'You loved Special items' },
  stickers: { icon: 'closetAlbum', label: 'Stickers', from: 'stickers', loved: 'You loved sending stickers' },
};

export const planGift = (named: boolean): Chapter[] => [{ id: 'gift' }, { id: 'perks' }, ...(named ? [] : [{ id: 'guest' } as const])];

const PODIUM = 3;
const SHOWN_PRIZES = 5;
const SHOWN_LOOKS = 3;
const RICH = 2;
const MONTH = 30;
const PACE_FROM = 10;
const WEARABLE = new Set(['skin', 'hat', 'body', 'hand_item']);

export const isWearable = ({ slot }: Pick<EarnedPrize, 'slot'>) => WEARABLE.has(slot);
export const monthlyPace = (amount: number, days: number) =>
  amount >= PACE_FROM && days > 0 ? Math.floor((amount / days) * MONTH / 10) * 10 : 0;

export function planStory(story: PlusStory | null | undefined, nextPrize: PreviewPrize | undefined, moment: StoryMoment): Chapter[] {
  const chapters: Chapter[] = [{ id: 'open' }];
  if (story) {
    const { flies, goals, prizeCount, prizes, days } = story;
    const earners = story.uses.filter((use) => use.flies > 0).sort((a, b) => b.flies - a.flies);
    if (flies > 0) {
      chapters.push({ id: 'flies', amount: flies, goals, top: earners[0]?.source, monthly: moment === 'active' ? 0 : monthlyPace(flies, days) });
    }
    if (prizeCount > 0 && prizes.length) chapters.push({ id: 'prizes', count: Math.max(prizeCount, prizes.length), items: prizes.slice(0, SHOWN_PRIZES).reverse() });
    const outfits = prizes.filter(isWearable).slice(0, SHOWN_LOOKS).reverse();
    if (outfits.length) chapters.push({ id: 'look', outfits });
    const uses = [...story.uses].sort((a, b) => b.times - a.times || b.flies - a.flies).slice(0, PODIUM);
    if (uses.length > 1 && uses[0].times > 1) chapters.push({ id: 'favorite', uses });
    if (flies <= 0 && prizeCount <= 0 && goals > 0) chapters.push({ id: 'goals', goals });
  }
  if (chapters.length <= RICH) chapters.push({ id: 'perks' });
  const item = nextPrize?.item;
  if (item && item.slot !== 'background' && item.slot !== 'container') chapters.push({ id: 'next', prize: nextPrize });
  chapters.push({ id: 'bye' });
  return chapters;
}

export const hasEarned = (story: PlusStory | null | undefined) => !!story && (story.flies > 0 || story.prizeCount > 0);

const many = (amount: number, one: string, more = `${one}s`) => `${amount.toLocaleString('en-US')} ${amount === 1 ? one : more}`;

export function chapterWords(chapter: Chapter, { moment, earned, days, frog, buddy, endDate }: {
  moment: StoryMoment; earned: boolean; days: number; frog: string; buddy: string; endDate?: string;
}): { title: string; text: string } {
  switch (chapter.id) {
    case 'open': return moment === 'active'
      ? { title: earned ? 'Your Plus so far' : 'Your Plus is on', text: earned ? `Look what you and ${frog} already got.` : `This is what Plus adds for ${frog}.` }
      : { title: days ? `Your ${days} days of Plus` : 'Your time with Plus', text: earned ? `Look what you and ${frog} got.` : `This is what Plus adds for ${frog}.` };
    case 'flies': return {
      title: chapter.amount === 1 ? 'extra fly' : 'extra flies',
      text: chapter.top ? `Most came from ${SOURCE_WORDS[chapter.top].from}.`
        : chapter.goals ? `On top of the flies from ${many(chapter.goals, 'goal')}.` : 'All on top of what Free gives.',
    };
    case 'goals': return { title: chapter.goals === 1 ? 'goal done' : 'goals done', text: 'Plus is made for people who finish things.' };
    case 'prizes': return { title: chapter.count === 1 ? 'extra prize' : 'extra prizes', text: 'All on top of what Free gives.' };
    case 'look': return { title: `Look at ${frog}!`, text: chapter.outfits.length > 1 ? 'All of it is yours to keep.' : 'Yours to keep.' };
    case 'favorite': return { title: SOURCE_WORDS[chapter.uses[0].source].loved, text: 'What you used most with Plus' };
    case 'next': return {
      title: `${chapter.prize.item?.name} is next`,
      text: chapter.prize.reached ? 'You already reached it. Plus opens it.' : `It waits at season tier ${chapter.prize.tier}, only with Plus.`,
    };
    case 'bye': return moment === 'active'
      ? { title: `${buddy} is here${endDate ? ` until ${endDate}` : ' for now'}`, text: `Keep Plus and ${buddy} stays with ${frog}.` }
      : { title: earned ? 'All you earned stays' : `${buddy} has to go`, text: earned ? `${buddy} only stays with Plus.` : `Plus brings ${buddy} back.` };
    case 'gift': return { title: 'You got Plus!', text: `${days} free ${days === 1 ? 'day' : 'days'} for you and ${frog}.` };
    case 'perks': return { title: 'More of everything', text: 'Just for doing your goals.' };
    case 'guest': return { title: 'Someone is waiting for you', text: 'Follow the light on your pond.' };
  }
}
