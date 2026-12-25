import type { ReactNode, Ref } from 'react';
import { Check, Clock3, Flame, Zap } from 'lucide-react';
import { FlyMark } from '@/components/ui/FlyAmount';
import type { Bonus } from '@/lib/bonus/types';
import { cn } from '@/lib/utils';
import styles from './Bonus.module.css';

export function bonusWords({ kind, day, finished, away }: Pick<Bonus, 'kind' | 'day' | 'finished'> & { away?: boolean }) {
  switch (kind) {
    case 'steps':
      return finished ? 'All steps done' : 'Halfway there';
    case 'rate':
      return `${day} in a row`;
    case 'buddy':
      return away ? 'Your friend finished too' : 'Done together';
    case 'later':
      return `Day ${day} bonus lands tomorrow`;
    default:
      return 'Bonus';
  }
}

export function BonusIcon({ kind, finished }: Pick<Bonus, 'kind' | 'finished'>): ReactNode {
  if (kind === 'later') return <Clock3 className="size-6" strokeWidth={3} />;
  if (kind === 'steps' && finished) return <Check className="size-4" strokeWidth={4.5} />;
  if (kind === 'rate') return <Flame className="size-[18px] text-[#e4570c]" fill="currentColor" strokeWidth={0} />;
  return null;
}

export function BonusTag({
  flies,
  icon,
  children,
  flyRef,
  flown = false,
  className,
}: {
  flies: number;
  icon?: ReactNode;
  children: ReactNode;
  flyRef?: Ref<HTMLSpanElement>;
  flown?: boolean;
  className?: string;
}) {
  return (
    <span className={cn(styles.tag, className)} data-flies={flies > 0 || undefined}>
      {flies > 0 ? (
        <>
          <span ref={flyRef} className={styles.tagFly} data-flown={flown || undefined}>
            <FlyMark size={38} alwaysPlay />
          </span>
          <b className={styles.tagAmount}>+{flies}</b>
        </>
      ) : (
        icon
      )}
      <span className={styles.tagWords}>{children}</span>
      {flies > 0 && icon}
    </span>
  );
}

export function DeepFocusBonus() {
  return (
    <span className={styles.inline}>
      <BonusTag flies={1} icon={<Zap aria-hidden className="size-4 fill-current" />}>Deep focus</BonusTag>
    </span>
  );
}
