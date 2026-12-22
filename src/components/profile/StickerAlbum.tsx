import { useState } from 'react';
import { PondSticker } from '@/components/ui/friends/PondSticker';
import { STICKERS } from '@/lib/friends/gifts';
import { ALBUM_DAYS, stickerDaysLeft, type CollectedSticker } from '@/lib/profile/profile';
import { cn } from '@/lib/utils';
import { ProfileCard } from './ProfileCard';
import styles from './Profile.module.css';

const PAGE = 6;
const TILTS = [-7, 5, -3, 8, -5, 4];

export function StickerAlbum({ stickers, onOpenFriends }: {
  stickers: CollectedSticker[];
  onOpenFriends: () => void;
}) {
  const [all, setAll] = useState(false);
  const [now] = useState(Date.now);
  const entries = stickers.map((sticker) => ({ ...sticker, left: stickerDaysLeft(sticker.at, now) }));
  const stuck = entries.filter((sticker) => sticker.left > 0);
  const ordered = [...stuck, ...entries.filter((sticker) => sticker.left === 0)];
  const shown = all ? ordered : ordered.slice(0, PAGE);
  const slots = Math.max(0, Math.max(3, Math.ceil(shown.length / 3) * 3) - shown.length);
  const line = stickers.length === 0
    ? `A sticker from a friend sticks here for ${ALBUM_DAYS} days.`
    : stuck.length === 0
      ? 'They all peeled off. Only a friend can bring one back.'
      : `They last ${ALBUM_DAYS} days. Only a friend can bring one back.`;
  return (
    <ProfileCard title="Sticker album" aside={stuck.length > 0 ? `${stuck.length} on the page` : undefined} className={styles.album}>
      <ul className="grid grid-cols-3 gap-x-2 gap-y-4 px-3 pb-4 pt-5">
        {shown.map((sticker, index) => {
          const name = STICKERS.find(({ id }) => id === sticker.id)?.name;
          const peeled = sticker.left === 0;
          const lastDay = sticker.left === 1;
          return (
            <li key={sticker.id} className="flex min-w-0 flex-col items-center gap-1.5 text-center">
              <span className="relative" role="img" aria-label={peeled ? `${name}, peeled off` : name}>
                <span className={cn('block', peeled && styles.stickerMark, lastDay && styles.stickerLoose)}>
                  <PondSticker id={sticker.id} size={84} tilt={TILTS[index % TILTS.length]} />
                </span>
                {!peeled && sticker.count > 1 && (
                  <span className={cn(styles.stickerCount, 'absolute -bottom-0.5 -right-1.5 rounded-full px-1.5 py-1 text-xs font-black leading-none tabular-nums')}>
                    ×{sticker.count}
                  </span>
                )}
              </span>
              <span className="flex max-w-full flex-col leading-tight">
                <span className="truncate text-[13px] font-bold"><bdi>{sticker.from}</bdi></span>
                {!peeled && (
                  <span className={cn('text-xs font-semibold', lastDay ? styles.lastDay : 'opacity-75')}>
                    {lastDay ? 'Last day' : `${sticker.left} days left`}
                  </span>
                )}
              </span>
            </li>
          );
        })}
        {Array.from({ length: slots }, (_, index) => (
          <li key={`slot-${index}`} aria-hidden className="flex items-start justify-center">
            <span className={styles.stickerSlot} />
          </li>
        ))}
      </ul>
      {ordered.length > PAGE && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)}
          className="-mt-2 min-h-11 w-full text-[13px] font-bold underline-offset-4 hover:underline focus-visible:outline-primary">
          {all ? 'Show fewer' : `Show all ${ordered.length}`}
        </button>
      )}
      <div className={cn(styles.albumFoot, 'flex items-center gap-3 px-4 py-3')}>
        <p className="min-w-0 flex-1 text-pretty text-[13px] font-semibold leading-snug">{line}</p>
        <button type="button" onClick={onOpenFriends}
          className="min-h-11 shrink-0 rounded-full bg-primary px-4 text-sm font-black text-primary-foreground active:translate-y-px focus-visible:outline-primary">
          {stickers.length ? 'Send one' : 'Send the first'}
        </button>
      </div>
    </ProfileCard>
  );
}
