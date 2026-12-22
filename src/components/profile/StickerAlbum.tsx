import { useState } from 'react';
import { PondSticker } from '@/components/ui/friends/PondSticker';
import { STICKERS } from '@/lib/friends/gifts';
import type { CollectedSticker } from '@/lib/profile/profile';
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
  const shown = all ? stickers : stickers.slice(0, PAGE);
  const slots = Math.max(0, Math.max(3, Math.ceil(shown.length / 3) * 3) - shown.length);
  return (
    <ProfileCard title="Sticker album" aside={stickers.length > 0 ? `${stickers.length} of ${STICKERS.length}` : undefined} className={styles.album}>
      <ul className="grid grid-cols-3 gap-x-2 gap-y-4 px-3 pb-4 pt-5">
        {shown.map((sticker, index) => (
          <li key={sticker.id} className="flex min-w-0 flex-col items-center gap-1.5 text-center">
            <span className="relative" role="img" aria-label={STICKERS.find(({ id }) => id === sticker.id)?.name}>
              <PondSticker id={sticker.id} size={84} tilt={TILTS[index % TILTS.length]} />
              {sticker.count > 1 && (
                <span className={cn(styles.stickerCount, 'absolute -bottom-0.5 -right-1.5 rounded-full px-1.5 py-1 text-xs font-black leading-none tabular-nums')}>
                  ×{sticker.count}
                </span>
              )}
            </span>
            <span className="max-w-full truncate text-[13px] font-bold"><bdi>{sticker.from}</bdi></span>
          </li>
        ))}
        {Array.from({ length: slots }, (_, index) => (
          <li key={`slot-${index}`} aria-hidden className="flex items-start justify-center">
            <span className={styles.stickerSlot} />
          </li>
        ))}
      </ul>
      {stickers.length === 0 ? (
        <div className="px-4 pb-4 text-center">
          <p className="text-pretty text-[14px] font-semibold leading-snug">Stickers from friends stay here for good.</p>
          <button type="button" onClick={onOpenFriends} className="min-h-11 px-3 text-sm font-black text-primary focus-visible:outline-primary">
            Send the first one
          </button>
        </div>
      ) : stickers.length > PAGE && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)}
          className={cn(styles.albumMore, 'min-h-12 w-full text-sm font-black focus-visible:outline-primary')}>
          {all ? 'Show fewer' : `Show all ${stickers.length}`}
        </button>
      )}
    </ProfileCard>
  );
}
