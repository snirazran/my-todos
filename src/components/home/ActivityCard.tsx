'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { useInView } from 'framer-motion';
import { X } from 'lucide-react';
import styles from './ActivityCard.module.css';

type ActivityCardProps = {
  look: 'game' | 'buddy';
  scene: (live: boolean) => ReactNode;
  title: ReactNode;
  detail: ReactNode;
  action: ReactNode;
  dismissLabel: string;
  onDismiss: () => void;
  onSeen?: () => void;
} & ({ href: string; onOpen?: never } | { onOpen: () => void; href?: never });

export function ActivityCard({
  look, scene, title, detail, action, dismissLabel, onDismiss, onSeen, href, onOpen,
}: ActivityCardProps) {
  const ref = useRef<HTMLElement>(null);
  const live = useInView(ref, { amount: 0.35 });
  const seen = useInView(ref, { once: true });
  useEffect(() => { if (seen) onSeen?.(); }, [seen, onSeen]);
  return (
    <article ref={ref} data-look={look} data-live={live} data-seen={seen} className={styles.card}>
      <div aria-hidden className={styles.scene}>{scene(live)}</div>
      <div className={styles.copy}>
        <h3 className={styles.title}>{title}</h3>
        <p className={styles.detail}>{detail}</p>
        {href ? (
          <Link className={styles.action} href={href} prefetch={false}><span>{action}</span></Link>
        ) : (
          <button className={styles.action} type="button" onClick={onOpen}><span>{action}</span></button>
        )}
      </div>
      <button type="button" aria-label={dismissLabel} title={dismissLabel} onClick={onDismiss} className={styles.dismiss}>
        <span><X size={14} strokeWidth={3} aria-hidden /></span>
      </button>
    </article>
  );
}
