'use client';

import Link from 'next/link';
import { Play } from 'lucide-react';
import { NutBoat } from '@/components/home/ActivityScenes';
import { useAuth } from '@/components/auth/AuthContext';
import type { FlyBoard } from '@/lib/flyChallenge';
import { pondCall } from '@/lib/flyRace';
import type { FrogIndices } from '@/lib/friends/indices';
import { useFlyData } from './flyClient';
import styles from './PondRace.module.css';

export function PondRace({ indices, paused }: { indices?: Partial<FrogIndices>; paused?: boolean }) {
  const { user, loading } = useAuth();
  const { data, error } = useFlyData<FlyBoard>('today', user?.uid, !!user && !loading, false);
  if (!data && !error) return null;
  const { title, rival } = pondCall(data);
  return (
    <Link href="/fly-catch?from=friends" prefetch={false} data-fly-fade data-paused={paused} className={styles.race}>
      <span className={styles.banner}>
        <span className={styles.copy}>
          <span className={styles.name}>Thorn Hop</span>
          <span dir="auto" className={styles.title}>{title}</span>
        </span>
        <span aria-hidden className={styles.play}><Play size={15} fill="currentColor" /></span>
      </span>
      <span aria-hidden className={styles.flier}>
        <svg className={styles.rope} viewBox="0 0 34 42" fill="none">
          <path d="M0 4Q14 26 32 34M0 28Q14 37 32 36" />
        </svg>
        <NutBoat indices={rival?.indices ?? indices} flying={!paused} />
      </span>
    </Link>
  );
}
