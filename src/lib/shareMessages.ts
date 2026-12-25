import { SITE_URL } from '@/lib/seo';
import type { QuestPromptOption } from '@/lib/quests/types';

export type ShareKind = 'gift' | 'goal' | 'friend' | 'parcel' | 'question' | 'game';

export type ShareMessage = { title: string; text: string };

export type SharePreview = {
  title: string;
  description: string;
  image: string;
  alt: string;
};

function clip(value: string, max: number) {
  const clean = value.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

export function inviteUrl(code: string, origin = SITE_URL) {
  return `${origin}/?ref=${encodeURIComponent(code)}`;
}

export function friendUrl(code: string, origin = SITE_URL) {
  return `${origin}/?friend=${encodeURIComponent(code)}`;
}

export function parcelUrl(code: string, id: string) {
  return `${friendUrl(code)}&gift=1#gift=${id}`;
}

export function questionUrl(voteCode?: string, promptId?: string) {
  if (voteCode) return `${SITE_URL}/vote/${encodeURIComponent(voteCode)}`;
  return promptId ? `${SITE_URL}/?q=${encodeURIComponent(promptId)}` : SITE_URL;
}

export function giftMessage(): ShareMessage {
  return {
    title: 'I got your frog a present',
    text: 'I got your frog a present 🎁 Yes, you have a frog now. Come see what’s inside:',
  };
}

export function goalMessage(goal: string): ShareMessage {
  return {
    title: 'You in?',
    text: `I need a partner for “${clip(goal, 120)}” and I picked you. When we both do it, our frogs get extra flies 🐸 You in?`,
  };
}

export function friendMessage(): ShareMessage {
  return {
    title: 'I saved you a lily pad',
    text: 'There’s an empty lily pad next to mine, and I saved it for you 🐸 Hop on:',
  };
}

export function parcelMessage(): ShareMessage {
  return {
    title: 'I wrapped something for your frog',
    text: 'I wrapped something for your frog and I’m not telling you what 🤐 First to open it keeps it:',
  };
}

export function questionMessage(
  question: string,
  options: QuestPromptOption[],
  reply = 'I’m not telling you mine until you tell me yours 👀',
  canVote = false,
): ShareMessage {
  const asked = question.toLowerCase();
  const named = options.every((option) => asked.includes(option.label.toLowerCase()));
  const choices = named
    ? []
    : options.map((option) => [option.emoji, option.label].filter(Boolean).join(' '));
  return {
    title: question,
    text: [
      'My frog asked me this today 🐸',
      '',
      question,
      ...choices,
      '',
      reply,
      '',
      canVote ? 'Vote, and you’ll see what I picked:' : 'Get a frog that asks you things too:',
    ].join('\n'),
  };
}

export function gameMessage(score: number): ShareMessage {
  return {
    title: 'Beat my Thorn Hop score',
    text: score > 0
      ? `I got ${score} in Thorn Hop today 🐸 You get the exact same thorns, so no excuses. Beat me:`
      : 'I got 0 in Thorn Hop today. Zero 🐸 You get the exact same thorns. Please do better:',
  };
}

export function sharePreview(
  kind: ShareKind,
  { name, goal, question, canVote, score }: {
    name?: string;
    goal?: string;
    question?: string;
    canVote?: boolean;
    score?: number;
  } = {},
): SharePreview {
  const who = (name && clip(name, 24)) || 'A friend';
  switch (kind) {
    case 'gift':
      return {
        title: `${who} left a gift for your frog 🎁`,
        description: 'No frog yet? You’re about to meet yours. Unwrap the gift, then feed your frog by finishing your to-dos. Free.',
        image: '/share/gift.jpg',
        alt: 'A frog peeking into a glowing gift box',
      };
    case 'goal':
      return {
        title: goal ? `${who} picked you for “${clip(goal, 60)}”` : `${who} wants you as a goal buddy`,
        description: 'One goal, two frogs. When you both finish, both frogs get extra flies. There’s a gift inside for yours, too.',
        image: '/share/goal.jpg',
        alt: 'Two frogs giving each other a high five',
      };
    case 'friend':
      return {
        title: `${who} saved you a lily pad`,
        description: 'Meet your own frog, feed it by finishing your to-dos, and share a pond with your friends. Free.',
        image: '/share/friend.jpg',
        alt: 'A frog pointing at the empty lily pad next to it',
      };
    case 'parcel':
      return {
        title: `${who} wrapped something for your frog`,
        description: 'The first one to open it keeps it. No frog yet? You’ll meet yours on the way in.',
        image: '/share/parcel.jpg',
        alt: 'Frogs sneaking up on a gift floating in a pond',
      };
    case 'question':
      return {
        title: question ? clip(question, 110) : 'My frog has a question for you',
        description: canVote
          ? `${who} already picked. Vote to find out if you match. No account needed.`
          : `${who} already picked. Your turn! Frogress is a to-do app with a pet frog that asks you fun questions like this one.`,
        image: '/share/question.jpg',
        alt: 'A frog holding up two cards with question marks',
      };
    case 'game':
      return {
        title: score ? `Score to beat: ${score}` : 'Can you beat my Thorn Hop score?',
        description: 'Thorn Hop: tap to flap, grab the flies, miss the thorns. Everyone gets the same course each day.',
        image: '/share/game.jpg',
        alt: 'A frog in a flying walnut shell squeezing between thorny branches',
      };
  }
}
