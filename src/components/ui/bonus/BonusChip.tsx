import { FlyIcon } from '@/components/ui/FlyAmount';
import { PackArt } from '@/components/ui/packs/PackArt';
import type { StreakBonusAhead } from '@/lib/bonus/types';
import styles from './Bonus.module.css';

export function BonusChip({ day, flies, gift }: StreakBonusAhead) {
  const label = `Finish today for your day ${day} bonus${flies > 0 ? `: ${flies} ${flies === 1 ? 'fly' : 'flies'}` : ''}${gift ? ' and a pack' : ''}`;
  return (
    <span aria-label={label} title={label} className={styles.chip}>
      {gift && <PackArt tier="fancy" className="h-[19px] w-[13px]" />}
      {flies > 0 && (
        <>
          <FlyIcon textPx={13} />+{flies}
        </>
      )}
      <span>today</span>
    </span>
  );
}
