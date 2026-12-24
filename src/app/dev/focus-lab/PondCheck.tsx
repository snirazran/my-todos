'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AchievementBadge } from '@/components/quests/AchievementBadge';
import { PondScene } from '@/components/ui/friends/PondHero';
import type { FriendSummary } from '@/lib/friends/indices';

const FRIENDS: FriendSummary[] = [
  { userId: 'maya', name: 'Maya', frogName: 'Pebble', indices: { skin: 1, hat: 3, body: 3, hand_item: 0 }, fliesToday: 12, tasksToday: 3, focusing: true, pinnedKeepsakeId: 'quiet-company', premium: true },
  { userId: 'noam', name: 'Noam', frogName: 'Moss', indices: { skin: 2, hat: 4, body: 0, hand_item: 3 }, fliesToday: 8, tasksToday: 2, pinnedKeepsakeId: 'seven-together' },
];

export function PondCheck({ q }: { q: URLSearchParams }) {
  const [host, setHost] = useState<Element | null>(null);
  const n = (key: string) => Number(q.get(key) ?? 0);
  useEffect(() => {
    const timer = setInterval(() => setHost(document.querySelector('[data-fly-hero]')), 300);
    return () => clearInterval(timer);
  }, []);
  const size = Math.min(57, Math.round(window.innerWidth * 0.146));
  return (
    <div className="relative h-full overflow-hidden">
      <PondScene
        friends={FRIENDS} indices={{ skin: n('skin'), hat: n('hat'), body: n('body'), hand_item: n('hand') }} premium={q.has('plus')}
        stickerPin={q.has('sticker') ? { id: 'x', sticker: 'hug', expiresAt: Date.now() + 9e6 } : undefined}
        keepsakes={[]} pinnedKeepsakeId={q.has('empty') ? null : 'quiet-company'} onOpenFriend={() => {}} onInvite={() => {}}
      />
      {host && createPortal(
        <span className="absolute z-10" style={{ width: size, height: size, left: `${n('l')}%`, bottom: `${n('b')}%` }}>
          <AchievementBadge metric="focus_minutes" level={4} className="size-full" />
        </span>, host)}
    </div>
  );
}
