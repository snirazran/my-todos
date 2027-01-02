import type { FriendSummary, FrogIndices } from './indices';

export const REQUEST_REST_DAYS = 30;

export type FrogRelation = 'friend' | 'incoming' | 'sent' | 'none';

export type FrogProfile = Pick<
  FriendSummary, 'userId' | 'frogName' | 'indices' | 'equippedItems' | 'roomLook' | 'streak' | 'premium'
> & { relation: FrogRelation; league: string | null };

export type FrogRef = { userId: string; name: string; indices?: FrogIndices; friend?: boolean };
