import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { QuestionVote, QuestionVoteMissing } from '@/components/quests/QuestionVote';
import { requireUserId } from '@/lib/auth';
import { VOTER_COOKIE, loadSharedQuestion, loadVoteView, readGuestId } from '@/lib/prompts/vote';
import { previewTags } from '@/lib/shareMetadata';
import { sharePreview } from '@/lib/shareMessages';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const shared = await loadSharedQuestion(code).catch(() => null);
  const preview = sharePreview('question', {
    name: shared?.name,
    question: shared?.question,
    canVote: !!shared,
  });
  return {
    title: preview.title,
    description: preview.description,
    robots: { index: false, follow: false },
    ...previewTags(preview, `/vote/${encodeURIComponent(code)}`),
  };
}

export default async function VotePage({ params }: Props) {
  const [{ code }, cookieStore, userId] = await Promise.all([
    params,
    cookies(),
    requireUserId().catch(() => null),
  ]);
  const view = await loadVoteView(code, {
    userId,
    guestId: readGuestId(cookieStore.get(VOTER_COOKIE)?.value),
  });
  return view ? <QuestionVote view={view} /> : <QuestionVoteMissing signedIn={!!userId} />;
}
