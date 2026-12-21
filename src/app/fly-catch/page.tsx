import type { Metadata } from 'next';
import { Suspense } from 'react';
import FlyCatchGame from '@/components/fly-game/FlyCatchGame';
import { openGraphFor } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Daily Fly Catch — the 30-second frog game',
  description:
    'Play the daily swarm with your frog. Catch gold flies, dodge traps and see how your score stacks up against friends and players around the world.',
  alternates: { canonical: '/fly-catch' },
  openGraph: {
    ...openGraphFor({
      title: 'Can you beat my Daily Fly Catch score?',
      description: 'One daily swarm. One ranked round. 30 seconds.',
      path: '/fly-catch',
    }),
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Daily Fly Catch',
    description: 'Catch the same swarm as your friends. A new challenge every day.',
  },
};

export default function FlyCatchPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#07170f]" />}>
      <FlyCatchGame />
    </Suspense>
  );
}
