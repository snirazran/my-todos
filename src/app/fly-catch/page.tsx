import type { Metadata } from 'next';
import { Suspense } from 'react';
import ThornHop from '@/components/fly-game/ThornHop';
import { sharePreview } from '@/lib/shareMessages';
import { previewTags, type ShareParams } from '@/lib/shareMetadata';

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<ShareParams>;
}): Promise<Metadata> {
  const { challenge, day } = await searchParams;
  const score = Number(challenge);
  const valid = Number.isSafeInteger(score) && score > 0 && score < 1000;
  const query = valid
    ? `?${new URLSearchParams({ challenge: String(score), ...(typeof day === 'string' ? { day: day.slice(0, 10) } : {}) })}`
    : '';
  return {
    title: 'Thorn Hop: the daily frog game',
    description:
      'Fly your frog from tree to tree, grab the flies and don’t touch the thorns. Everyone gets the same course each day, and your best run counts.',
    alternates: { canonical: '/fly-catch' },
    ...previewTags(sharePreview('game', { score: valid ? score : undefined }), `/fly-catch${query}`),
  };
}

export default function FlyCatchPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#2c5a50]" />}>
      <ThornHop />
    </Suspense>
  );
}
