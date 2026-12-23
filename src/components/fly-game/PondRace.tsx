'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Play } from 'lucide-react';
import { NutBoat } from '@/components/home/ActivityScenes';
import { useAuth } from '@/components/auth/AuthContext';
import { HEADER_CONTROL_ICON_BUTTON } from '@/components/ui/MobileHeaderActions';
import type { FlyBoard } from '@/lib/flyChallenge';
import { pondCall } from '@/lib/flyRace';
import type { FrogIndices } from '@/lib/friends/indices';
import { frogStampCovers, warmFrogStamps } from '@/lib/frogStampEngine';
import { cn } from '@/lib/utils';
import { readLocal, saveLocal, useFlyData } from './flyClient';
import { ThornHopIcon } from './ThornHopIcon';
import styles from './PondRace.module.css';

const HREF = '/fly-catch?from=friends';
const VISIT_MS = 7000;
const SETTLE_MS = 900;
const FROG_PX = 240;

type Visit = { title: string; indices?: FrogIndices };
type Seen = { day: string; passed?: string };

function usePondCall() {
  const { user, loading } = useAuth();
  const { data } = useFlyData<FlyBoard>('today', user?.uid, !!user && !loading, false);
  const call = useMemo(() => pondCall(data), [data]);
  return { uid: user?.uid, day: data?.day, call };
}

export function PondRaceButton() {
  const { call } = usePondCall();
  return (
    <Link href={HREF} prefetch={false} data-pond-race
      aria-label={'Play Thorn Hop' + (call ? '. ' + call.title : '')}
      className={cn(HEADER_CONTROL_ICON_BUTTON, 'relative touch-manipulation before:absolute before:-inset-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary')}>
      <ThornHopIcon size={34} />
    </Link>
  );
}

export function PondRace({ paused = false }: { paused?: boolean }) {
  const { uid, day, call } = usePondCall();
  const ref = useRef<HTMLAnchorElement>(null);
  const [visit, setVisit] = useState<Visit | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (visit || paused || !uid || !day || !call) return;
    const key = 'frogress.pond-race.' + uid;
    const seen = readLocal<Seen>(key);
    const passed = call.passed ? call.rival.name + ':' + call.rival.score : undefined;
    const today = seen?.day === day ? seen : undefined;
    if (today && (!passed || today.passed === passed)) return;
    const { indices } = call.rival;
    const cancelWarm = warmFrogStamps([indices ?? {}], FROG_PX);
    let timer: ReturnType<typeof setTimeout>;
    const start = () => {
      if (!frogStampCovers(indices ?? {}, 1, 1)) {
        timer = setTimeout(start, 200);
        return;
      }
      saveLocal(key, { day, passed: passed ?? today?.passed });
      setVisit({ title: call.title, indices });
    };
    timer = setTimeout(start, SETTLE_MS);
    return () => {
      clearTimeout(timer);
      cancelWarm();
    };
  }, [visit, paused, uid, day, call]);

  useEffect(() => {
    if (!visit || paused || leaving) return;
    const timer = setTimeout(() => {
      const from = ref.current?.getBoundingClientRect();
      const to = document.querySelector('[data-pond-race]')?.getBoundingClientRect();
      if (from && to) {
        ref.current!.style.setProperty('--dx', to.left + to.width / 2 - from.left - from.width / 2 + 'px');
        ref.current!.style.setProperty('--dy', to.top + to.height / 2 - from.top - from.height / 2 + 'px');
      }
      setLeaving(true);
    }, VISIT_MS);
    return () => clearTimeout(timer);
  }, [visit, paused, leaving]);

  if (!visit) return null;
  return (
    <Link ref={ref} href={HREF} prefetch={false} data-fly-fade data-paused={paused} data-leaving={leaving} className={styles.race}
      onAnimationEnd={event => {
        if (!leaving || event.target !== event.currentTarget) return;
        setVisit(null);
        setLeaving(false);
      }}>
      <span className={styles.tow}>
        <span className={styles.banner}>
          <span className={styles.copy}>
            <span className={styles.name}>Thorn Hop</span>
            <span dir="auto" className={styles.title}>{visit.title}</span>
          </span>
          <span aria-hidden className={styles.play}><Play size={15} fill="currentColor" /></span>
        </span>
        <span aria-hidden className={styles.flier}>
          <svg className={styles.rope} viewBox="0 0 100 84" fill="none">
            <path d="M-6 31Q8 50 30 62M-6 53Q8 62 30 64" />
            <path d="M-6 31Q8 50 30 62M-6 53Q8 62 30 64" />
            <circle cx="-6" cy="31" r="2.6" />
            <circle cx="-6" cy="53" r="2.6" />
          </svg>
          <NutBoat indices={visit.indices} flying={!paused} />
        </span>
      </span>
    </Link>
  );
}
