import type { Metadata } from 'next';
import connectMongo from '@/lib/mongoose';
import QuestPromptModel from '@/lib/models/QuestPrompt';
import ReferralModel from '@/lib/models/Referral';
import UserModel from '@/lib/models/User';
import { normalizeFriendCode } from '@/lib/friends/code';
import { containsProfanity } from '@/lib/profanity';
import { openGraphFor, twitterFor } from '@/lib/seo';
import { sharePreview, type SharePreview } from '@/lib/shareMessages';

const LOOKUP_MS = 2500;

export type ShareParams = Record<string, string | string[] | undefined>;

export type Person = { name?: string; frogName?: string } | null;

function param(params: ShareParams, key: string) {
  const value = params[key];
  return (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 80) ?? '';
}

function publicText(value?: string) {
  const text = value?.trim() ?? '';
  return !text || containsProfanity(text) || /[<>]|https?:|www\.|\.(com|net|org|io)\b/i.test(text) ? '' : text;
}

export function firstName(person: Person) {
  return publicText((person?.name || person?.frogName || '').trim().split(/\s+/)[0]);
}

async function invitePreview(code: string) {
  const referral = await ReferralModel.findOne({ code })
    .select('inviterId buddyTask claimedByUserId')
    .lean<{ inviterId: string; buddyTask?: { text?: string } | null; claimedByUserId?: string | null } | null>();
  if (!referral) return sharePreview('gift');
  const name = firstName(await UserModel.findById(referral.inviterId).select('name frogName').lean<Person>());
  if (!referral.buddyTask?.text) return sharePreview('gift', { name });
  return sharePreview('goal', {
    name,
    goal: referral.claimedByUserId ? undefined : publicText(referral.buddyTask.text),
  });
}

async function friendPreview(code: string, kind: 'friend' | 'parcel' | 'question', promptId: string) {
  const [person, prompt] = await Promise.all([
    code
      ? UserModel.findOne({ friendCode: normalizeFriendCode(code) }).select('name frogName').lean<Person>()
      : null,
    promptId
      ? QuestPromptModel.findOne({ promptId, kind: { $in: ['poll', 'this_or_that'] } })
          .select('question')
          .lean<{ question?: string } | null>()
      : null,
  ]);
  return sharePreview(kind, { name: firstName(person), question: prompt?.question });
}

async function loadPreview(params: ShareParams): Promise<SharePreview | null> {
  const ref = param(params, 'ref');
  const friend = param(params, 'friend');
  const promptId = param(params, 'q');
  if (!ref && !friend && !promptId) return null;
  const kind = promptId ? 'question' : param(params, 'gift') ? 'parcel' : 'friend';
  const lookup = connectMongo().then(() =>
    ref ? invitePreview(ref) : friendPreview(friend, kind, promptId),
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      lookup,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Share preview timed out')), LOOKUP_MS);
      }),
    ]);
  } catch {
    return sharePreview(ref ? 'gift' : kind);
  } finally {
    clearTimeout(timer);
  }
}

export function previewTags(preview: SharePreview, path: string): Pick<Metadata, 'openGraph' | 'twitter'> {
  const images = [{ url: preview.image, width: 1200, height: 630, alt: preview.alt }];
  return {
    openGraph: { ...openGraphFor({ ...preview, path }), images },
    twitter: { ...twitterFor(preview), images },
  };
}

export async function shareTags(params: ShareParams) {
  const preview = await loadPreview(params);
  if (!preview) return null;
  const query = new URLSearchParams();
  for (const key of ['ref', 'friend', 'gift', 'q']) {
    const value = param(params, key);
    if (value) query.set(key, value);
  }
  return previewTags(preview, `/?${query}`);
}
