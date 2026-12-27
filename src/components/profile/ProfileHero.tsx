import { useMemo } from 'react';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { PlanPond } from '@/components/ui/plus/PlusPlayground';
import { HOME_CARD_SURFACE } from '@/components/ui/taskSurfaces';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import type { ProfileStory } from '@/lib/profile/profile';
import { cn } from '@/lib/utils';
import styles from './Profile.module.css';

function OwnPond() {
  const { indices } = useWardrobeIndices(true);
  return (
    <div aria-hidden className={styles.ownPond}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/lake/wide.webp" alt="" draggable={false} className={styles.ownPondArt} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/lake/pad-green.webp" alt="" draggable={false} className={styles.ownPad} />
      <span className={styles.ownFrog}>
        <FrogSnapshot indices={indices} width="100%" height="100%" visualOffsetY={0} oversample={1.5} />
      </span>
    </div>
  );
}

function PlusPond() {
  const { indices } = useWardrobeIndices(true);
  return <div className={styles.plusPond}><PlanPond look={indices} membership /></div>;
}

export function ProfileHero({ yourName, frogName, joinedAt, daysTogether, character, isPremium, plusEarned, stats, onOpenPlus }: {
  yourName: string;
  frogName: string;
  joinedAt?: string;
  daysTogether?: number;
  character: string | null;
  isPremium: boolean;
  plusEarned?: ProfileStory['plusEarned'];
  stats: { label: string; value: string | number }[];
  onOpenPlus?: () => void;
}) {
  const since = useMemo(() => {
    const date = joinedAt ? new Date(joinedAt) : null;
    return date && Number.isFinite(date.getTime())
      ? date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      : null;
  }, [joinedAt]);
  return (
    <div className={cn(HOME_CARD_SURFACE, 'overflow-hidden rounded-[28px]')}>
      {isPremium ? <PlusPond /> : <OwnPond />}
      <div className="px-4 pb-4 pt-1 text-center">
        <h2 className="text-balance text-[26px] font-black leading-tight tracking-tight [overflow-wrap:anywhere]">
          <bdi>{yourName}</bdi> <span className="text-primary">&amp;</span> <bdi>{frogName}</bdi>
        </h2>
        {since && (
          <p className="mt-0.5 text-[13px] font-semibold text-muted-foreground">
            Together since {since}{daysTogether && daysTogether > 1 ? ` · ${daysTogether.toLocaleString()} days` : ''}
          </p>
        )}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
          {isPremium ? (
            <span className={cn(styles.plusChip, 'inline-flex h-8 items-center rounded-full px-3 text-[13px] font-black')}>
              Plus member
            </span>
          ) : onOpenPlus && (
            <button type="button" onClick={onOpenPlus}
              className="relative inline-flex h-8 items-center rounded-full px-3 text-[13px] font-black text-amber-800 ring-2 ring-inset ring-amber-300 after:absolute after:-inset-1.5 hover:bg-amber-50 focus-visible:outline-primary dark:text-amber-200 dark:ring-amber-500/50 dark:hover:bg-amber-500/10">
              Go Plus
            </button>
          )}
          {character && (
            <span className="inline-flex h-8 items-center rounded-full bg-primary/10 px-3 text-[13px] font-black text-[#386c34] dark:text-primary">
              {character}
            </span>
          )}
        </div>
        {stats.length > 0 && (
          <dl className="mt-4 flex w-full divide-x divide-border border-t border-border/60 pt-4">
            {stats.map(({ label, value }) => (
              <div key={label} className="flex min-w-0 flex-1 flex-col-reverse gap-1 px-1">
                <dt className="text-xs font-bold text-muted-foreground">{label}</dt>
                <dd className="text-[22px] font-black leading-tight tracking-tight tabular-nums narrow:text-lg">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {plusEarned && (
          <p className="mt-4 rounded-2xl bg-amber-100/70 px-3 py-2.5 text-balance text-[13px] font-bold leading-snug text-amber-900 dark:bg-amber-400/10 dark:text-amber-100">
            Plus brought you {[
              plusEarned.flies > 0 && `${plusEarned.flies.toLocaleString()} extra ${plusEarned.flies === 1 ? 'fly' : 'flies'}`,
              plusEarned.rareItems > 0 && `${plusEarned.rareItems} rare ${plusEarned.rareItems === 1 ? 'outfit' : 'outfits'}`,
            ].filter(Boolean).join(' and ')}
          </p>
        )}
      </div>
    </div>
  );
}
