import type { Metadata } from 'next';
import { Suspense } from 'react';
import ThornHop from '@/components/fly-game/ThornHop';
import { openGraphFor } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Thorn Hop: the daily frog game',
  description:
    'Fly your frog from tree to tree, grab the flies and don’t touch the thorns. Everyone gets the same course each day, and your best run counts.',
  alternates: { canonical: '/fly-catch' },
  openGraph: {
    ...openGraphFor({
      title: 'Can you beat my Thorn Hop score?',
      description: 'Same thorns for everyone today. Tap to flap.',
      path: '/fly-catch',
    }),
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Thorn Hop',
    description: 'Dodge the same thorns as your friends. A new course every day.',
  },
};

export default function FlyCatchPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#2c5a50]" />}>
      <ThornHop />
    </Suspense>
  );
}
