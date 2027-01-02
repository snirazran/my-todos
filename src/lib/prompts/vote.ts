import { cache } from 'react';
import type { Types } from 'mongoose';
import connectMongo from '@/lib/mongoose';
import PromptAnswerModel from '@/lib/models/PromptAnswer';
import PromptTallyModel from '@/lib/models/PromptTally';
import PromptVoteModel from '@/lib/models/PromptVote';
import QuestPromptModel from '@/lib/models/QuestPrompt';
import UserModel from '@/lib/models/User';
import { areFriends, ensureFriendCode, generateFriendCode, normalizeFriendCode } from '@/lib/friends/code';
import { equippedToIndices } from '@/lib/friends/indices';
import type { QuestPromptOption } from '@/lib/quests/types';
import { firstName } from '@/lib/shareMetadata';
import { buildById, getCachedCatalog } from '@/lib/skins/getCatalog';
import type { VoteReveal, VoteView, VoteViewer } from './voteTypes';

export const VOTER_COOKIE = 'frogress_voter';

const COMMUNITY = { $in: ['poll', 'this_or_that'] };
const MAX_VOTES_PER_LINK = 500;

export type Voter = { userId?: string | null; guestId?: string | null };

export function readGuestId(cookie?: string) {
  return cookie && /^[0-9a-f-]{36}$/.test(cookie) ? `guest:${cookie}` : null;
}

type Owner = {
  name?: string;
  frogName?: string;
  wardrobe?: { equipped?: Partial<Record<string, string | null>> };
};

export async function ensureVoteCode(userId: string, promptId: string): Promise<string | null> {
  await connectMongo();
  const answer = await PromptAnswerModel.findOne({
    userId,
    promptId,
    kind: COMMUNITY,
    optionId: { $exists: true },
  })
    .sort({ createdAt: -1 })
    .select('shareCode')
    .lean<{ _id: Types.ObjectId; shareCode?: string } | null>();
  if (!answer) return null;
  if (answer.shareCode) return answer.shareCode;

  for (let i = 0; i < 5; i++) {
    try {
      await PromptAnswerModel.updateOne(
        { _id: answer._id, shareCode: { $exists: false } },
        { $set: { shareCode: generateFriendCode() } },
      );
      const after = await PromptAnswerModel.findById(answer._id)
        .select('shareCode')
        .lean<{ shareCode?: string } | null>();
      return after?.shareCode ?? null;
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
    }
  }
  throw new Error('Could not create a link');
}

export const loadSharedQuestion = cache(async (rawCode: string) => {
  const code = normalizeFriendCode(rawCode);
  if (!/^[A-Z0-9]{10}$/.test(code)) return null;
  await connectMongo();
  const answer = await PromptAnswerModel.findOne({ shareCode: code })
    .select('userId promptId optionId')
    .lean<{ userId: string; promptId: string; optionId?: string } | null>();
  if (!answer?.optionId) return null;
  const [prompt, owner] = await Promise.all([
    QuestPromptModel.findOne({ promptId: answer.promptId, kind: COMMUNITY })
      .select('question options')
      .lean<{ question: string; options?: QuestPromptOption[] } | null>(),
    UserModel.findById(answer.userId).select('name frogName wardrobe.equipped').lean<Owner | null>(),
  ]);
  const options = (prompt?.options ?? []).map(({ id, label, emoji }) => ({ id, label, emoji }));
  if (!prompt || !owner || !options.some((option) => option.id === answer.optionId)) return null;
  return {
    code,
    ownerId: answer.userId,
    promptId: answer.promptId,
    theirs: answer.optionId,
    question: prompt.question,
    options: options as QuestPromptOption[],
    name: firstName(owner),
    equipped: owner.wardrobe?.equipped,
  };
});

type SharedQuestion = NonNullable<Awaited<ReturnType<typeof loadSharedQuestion>>>;

async function findPick(shared: SharedQuestion, voter: Voter): Promise<string | null> {
  if (voter.userId === shared.ownerId) return shared.theirs;
  const ids = [voter.userId, voter.guestId].filter((id): id is string => !!id);
  if (ids.length === 0) return null;
  const vote = await PromptVoteModel.findOne({ shareCode: shared.code, voterId: { $in: ids } })
    .select('optionId')
    .lean<{ optionId: string } | null>();
  if (vote || !voter.userId) return vote?.optionId ?? null;
  const answer = await PromptAnswerModel.findOne({ userId: voter.userId, promptId: shared.promptId })
    .sort({ createdAt: -1 })
    .select('optionId')
    .lean<{ optionId?: string } | null>();
  return answer?.optionId ?? null;
}

async function reveal(shared: SharedQuestion, mine: string): Promise<VoteReveal> {
  const tally = await PromptTallyModel.findOne({ promptId: shared.promptId }).lean<{
    counts?: Record<string, number>;
    total?: number;
  } | null>();
  return {
    theirs: shared.theirs,
    mine,
    total: Math.max(0, tally?.total ?? 0),
    counts: tally?.counts ?? {},
  };
}

async function viewerFor(shared: SharedQuestion, userId?: string | null): Promise<VoteViewer> {
  if (!userId) return 'visitor';
  if (userId === shared.ownerId) return 'self';
  return (await areFriends(userId, shared.ownerId)) ? 'friend' : 'member';
}

export async function loadVoteView(code: string, voter: Voter): Promise<VoteView | null> {
  const shared = await loadSharedQuestion(code);
  if (!shared) return null;
  const [mine, viewer, friendCode, catalog] = await Promise.all([
    findPick(shared, voter),
    viewerFor(shared, voter.userId),
    ensureFriendCode(shared.ownerId),
    getCachedCatalog(),
  ]);
  return {
    code: shared.code,
    promptId: shared.promptId,
    question: shared.question,
    options: shared.options,
    name: shared.name,
    friendCode,
    indices: equippedToIndices(shared.equipped, buildById(catalog)),
    viewer,
    reveal: mine ? await reveal(shared, mine) : null,
  };
}

export async function castVote(code: string, optionId: string, voter: Voter): Promise<VoteReveal> {
  const shared = await loadSharedQuestion(code);
  if (!shared) throw new Error('This question hopped away');
  if (!shared.options.some((option) => option.id === optionId) || !/^[\w-]{1,32}$/.test(optionId)) {
    throw new Error('Pick an answer first');
  }
  const earlier = await findPick(shared, voter);
  if (earlier) return reveal(shared, earlier);

  const voterId = voter.userId ?? voter.guestId;
  if (!voterId) throw new Error('Could not save your vote');
  if ((await PromptVoteModel.countDocuments({ shareCode: shared.code })) >= MAX_VOTES_PER_LINK) {
    throw new Error('This link has all the votes it can hold');
  }
  try {
    await PromptVoteModel.create({
      shareCode: shared.code,
      ownerId: shared.ownerId,
      voterId,
      promptId: shared.promptId,
      optionId,
    });
  } catch (error: any) {
    if (error?.code !== 11000) throw error;
    return reveal(shared, (await findPick(shared, voter)) ?? optionId);
  }
  await PromptTallyModel.updateOne(
    { promptId: shared.promptId },
    { $inc: { [`counts.${optionId}`]: 1, total: 1 } },
    { upsert: true },
  );
  return reveal(shared, optionId);
}
