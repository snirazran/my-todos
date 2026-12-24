'use client';

import { create } from 'zustand';
import type { FrogEmote } from '@/lib/frogEmotes';
import type { FrogAskKind, Reply } from './frogVoice';

type Greeting = { text: string; emote: FrogEmote; at: number; day?: string; nextCount?: number; reply?: Reply };
type Item = { id: string; date: string; text: string; done: boolean };
type Ask = { kind: FrogAskKind; text: string; at: number };
export type Arrival = {
  visit: string;
  type: string;
  items?: Item[];
  today?: string;
  day?: string;
  nextCount?: number;
  episode?: string;
  trip?: number;
  mail?: string;
  gift?: string;
  reply?: Reply;
  at: number;
};
type State = { greeting: Greeting | null; arrival: Arrival | null; detail: string | null; ask: Ask | null };

export const usePushGreeting = create<State>(() => ({ greeting: null, arrival: null, detail: null, ask: null }));

export function greet(text: string, emote: FrogEmote = 'hop') {
  usePushGreeting.setState({ greeting: { text, emote, at: Date.now() } });
}

export function onArrival(arrival: Arrival) {
  const { type, items, day, nextCount, reply, at } = arrival;
  usePushGreeting.setState({ arrival, greeting: null, detail: null, ask: null });
  if (type === 'adventure_back' || arrival.mail || type === 'pond_mail' || arrival.gift) return;
  if (items?.length && items.every(t => t.done)) return greet(type === 'buddy_completed' ?
    'You both did it. That calls for a very small parade.' : 'Already done. You beat me here.', 'celebrate');
  if (type === 'streak_saver' && (nextCount || !reply)) {
    const text = items?.length ? 'Here’s what counts today. I’ll keep you company.' : 'There you are. I saved you the flat bit of the rock.';
    usePushGreeting.setState({ greeting: { text, emote: 'love', day, nextCount, reply, at } });
    return;
  }
  if (reply?.ask) return usePushGreeting.setState({ ask: { kind: reply.ask, text: reply.text, at } });
  if (reply?.text) return greet(reply.text, reply.emote);
  if (type === 'buddy_completed') return greet('I’m cheering in stereo.', 'tada');
  if (type === 'scheduled_task_reminder') return greet(items && items.length > 1 ?
    'Here they are. Pick whichever one you like.' : 'Found it. I’ll sit with you for this one.', 'love');
  if (type === 'updated') return greet('A few things have changed. Let’s see where we are.');
  if (type.startsWith('buddy_')) greet('Room for two. I scooted over.', 'love');
}

export function takePushGreeting() {
  const { greeting } = usePushGreeting.getState();
  if (!greeting) return null;
  usePushGreeting.setState({ greeting: null });
  return Date.now() - greeting.at > 60_000 ? null : greeting;
}
