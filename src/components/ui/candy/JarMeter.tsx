'use client';

import { PackArt } from '@/components/ui/packs/PackArt';
import type { PackTier } from '@/lib/packs/tiers';
import { cn } from '@/lib/utils';
import styles from './Candy.module.css';

export function JarMeter({ have, need, waiting, tier = 'simple', className }: {
  have: number;
  need: number;
  waiting?: boolean;
  tier?: PackTier;
  className?: string;
}) {
  const shown = Math.min(have, need);
  const left = need - shown;
  return (
    <span className={cn('flex w-full min-w-0 items-center gap-2.5', className)}>
      <span className="min-w-0 flex-1">
        <span role="img" aria-label={`${shown} of ${need} candies`} className={styles.bar}>
          <span className={styles.fill} style={{ width: `${Math.max(shown ? 9 : 0, (shown / need) * 100)}%` }} />
          <span className={styles.count}>{shown} / {need}</span>
        </span>
        <span className="mt-1 block text-[13px] font-bold leading-tight">
          {waiting
            ? 'You won this week’s pack! These count for the next one'
            : left > 0 ? `${left} more ${left === 1 ? 'candy' : 'candies'} for a pack` : 'Full!'}
        </span>
      </span>
      <PackArt tier={tier} className="h-[52px] w-[35px] shrink-0 rotate-6" />
    </span>
  );
}
