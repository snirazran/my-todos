import type { FrogIndices } from '@/lib/friends/indices';
import type { QuestPromptOption } from '@/lib/quests/types';

export type VoteReveal = {
  theirs: string;
  mine: string;
  total: number;
  counts: Record<string, number>;
};

export type VoteViewer = 'visitor' | 'member' | 'friend' | 'self';

export type VoteView = {
  code: string;
  promptId: string;
  question: string;
  options: QuestPromptOption[];
  name: string;
  friendCode: string;
  indices: FrogIndices;
  viewer: VoteViewer;
  reveal: VoteReveal | null;
};
