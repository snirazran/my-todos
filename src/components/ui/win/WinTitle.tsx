import type { CSSProperties, Ref } from 'react';
import type { Rarity } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import { winVars } from './winLooks';
import styles from './Win.module.css';

export function WinTitle({
  text,
  rarity,
  shown,
  lifted,
  lift,
  titleRef,
  calm,
  wave,
  className,
}: {
  text: string;
  rarity: Rarity;
  shown: boolean;
  lifted?: boolean;
  lift?: number;
  titleRef?: Ref<HTMLParagraphElement>;
  calm?: boolean;
  wave?: number;
  className?: string;
}) {
  const words = text.split(' ');
  let index = 0;
  return (
    <p
      ref={titleRef}
      className={cn(styles.title, className)}
      data-shown={shown || undefined}
      data-lifted={lifted || undefined}
      data-calm={calm || undefined}
      style={{ ...winVars(rarity), '--letters': Math.max(8, text.length), ...(lift === undefined ? null : { '--title-lift': `${lift}px` }), ...(wave === undefined ? null : { '--wave': `${Math.round(wave)}ms` }) } as CSSProperties}
    >
      <span className="sr-only">{shown ? text : ''}</span>
      <span aria-hidden key={text} className={styles.word}>
        {words.map((word, at) => (
          <span key={at} className={styles.run}>
            {Array.from(word).map((letter) => {
              const order = index;
              index += 1;
              return (
                <span key={order} className={styles.letter} data-letter={letter} style={{ '--i': order } as CSSProperties}>
                  {letter}
                </span>
              );
            })}
          </span>
        ))}
      </span>
    </p>
  );
}
