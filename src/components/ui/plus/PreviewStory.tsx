import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PlusPreviewPayload } from '@/hooks/usePlusPreview';
import { PLUS_PREVIEW_DAYS } from '@/lib/plus/preview';
import { PLUS_PERKS, prizeName } from '@/lib/plusPaywall';
import { RewardFly } from '../FlyAmount';
import { Icon } from '../Icon';
import { ItemArt } from '../skins/ItemArt';
import styles from './PlusPlayground.module.css';

export function PreviewStory({ intro, ended, pet, endDate, recap, loading }: {
  intro: boolean;
  ended: boolean;
  pet: string;
  endDate?: string;
  recap?: PlusPreviewPayload;
  loading?: boolean;
}) {
  const { flies = 0, rareItems = 0, outfits } = recap?.earned ?? {};
  const earned = flies > 0 || rareItems > 0;
  const title = intro ? `${PLUS_PREVIEW_DAYS} free days of Plus!`
    : ended ? `Your ${PLUS_PREVIEW_DAYS} days of Plus`
    : 'Your Plus preview is on';
  const text = intro ? `For you and ${pet}, starting now! You keep everything you earn.`
    : ended ? earned
      ? 'Your preview ended. These bonuses are yours to keep. No charge.'
      : 'You’re back on Free. No charge. Here’s what you can unlock with Plus.'
    : `Free${endDate ? ` until ${endDate}` : ' for a limited time'}. Nothing to cancel.${earned ? ' Here’s what Plus added so far.' : ''}`;
  return (
    <div className={styles.story} aria-live="polite" aria-atomic="true">
      {intro && (
        <div className={styles.giftIcon} aria-hidden>
          <Icon name="frogPlus" size="100%" />
          <svg viewBox="0 0 160 100" fill="#fff8ad" stroke="#e79c2d" strokeWidth="1.5" strokeLinejoin="round">
            <path d="M31 13Q32 24 41 25Q32 26 31 37Q30 26 21 25Q30 24 31 13Z" />
            <path d="M133 46Q134 55 142 56Q134 57 133 66Q132 57 124 56Q132 55 133 46Z" />
            <path fill="white" stroke="none" d="M20 48Q21 55 26 56Q21 57 20 64Q19 57 14 56Q19 55 20 48M145 30Q146 35 150 36Q146 37 145 42Q144 37 140 36Q144 35 145 30" />
          </svg>
        </div>
      )}
      <h2>{title}</h2>
      <p>{text}</p>
      <div className={styles.tally} data-gift={intro || undefined}>
        {loading ? <span role="status">Checking your rewards…</span> : earned ? (
          <>
            {flies > 0 && <span>
              <RewardFly size={58} />
              <span><strong>+{flies.toLocaleString('en-US')}</strong>bonus {flies === 1 ? 'fly' : 'flies'}</span>
            </span>}
            {rareItems > 0 && <span>
              {outfits?.[0] ? <span className="relative size-11" aria-hidden><ItemArt item={outfits[0]} /></span>
                : <Icon name="wardrobe" size={40} />}
              <span><strong>{rareItems}</strong>{rareItems === 1 ? 'rare+ item' : 'rare+ items'}</span>
            </span>}
          </>
        ) : (
          <>
            <span><Icon name="quests" size={42} /><span><strong>{PLUS_PERKS.flies.plus}</strong>quest flies</span></span>
            <span><Icon name="closetPacks" size={42} /><span><strong>{PLUS_PERKS.gifts.plus}</strong>prizes per pack</span></span>
          </>
        )}
      </div>
    </div>
  );
}

export function PreviewWardrobe({ recap, index, change }: {
  recap: PlusPreviewPayload;
  index: number;
  change: (index: number) => void;
}) {
  const { earned: { outfits = [] }, nextPrize, seasonSet } = recap;
  const count = outfits.length + Number(!!nextPrize);
  const owned = index < outfits.length ? outfits[index] : undefined;
  const next = owned ? undefined : nextPrize;
  const set = next && seasonSet && seasonSet.total > 0 ? ` · Set ${seasonSet.have}/${seasonSet.total}` : '';
  return (
    <div className={styles.wardrobe} role="group" aria-label="Plus rewards">
      {count > 1 && <button type="button" aria-label="Previous reward" onClick={() => change((index + count - 1) % count)}>
        <ChevronLeft aria-hidden size={20} strokeWidth={3} />
      </button>}
      <span aria-live="polite" aria-atomic="true">
        <small>{next ? `${next.reached ? 'Ready with Plus' : 'Unlock at Plus tier ' + next.tier}${set}` : 'Yours to keep'}</small>
        {next ? prizeName(next) : owned?.name}
      </span>
      {count > 1 && <button type="button" aria-label="Next reward" onClick={() => change((index + 1) % count)}>
        <ChevronRight aria-hidden size={20} strokeWidth={3} />
      </button>}
    </div>
  );
}
