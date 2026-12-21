'use client';

import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import { PondBloom } from '@/components/ui/PondBloom';
import { OnboardingHeading } from './OnboardingFrogHeader';
import styles from './BreathGuide.module.css';

const cues = { ready: 'Follow the petals', inhale: 'Breathe in', exhale: 'Breathe out', rest: 'Ready for a catch?' };

export function BreathGuide({ fed, pending, frog }: { fed: boolean; pending: boolean; frog: string }) {
  const [phase, setPhase] = useState<keyof typeof cues>('ready');
  const reduced = useReducedMotion();
  const prompt = reduced && phase === 'ready' ? 'At your own pace' : cues[phase];

  useEffect(() => {
    if (fed || pending || phase === 'rest') return;
    const timer = window.setTimeout(() => {
      setPhase(phase === 'ready' ? 'inhale' : phase === 'inhale' ? 'exhale' : 'rest');
    }, phase === 'ready' ? 1250 : phase === 'inhale' ? 3500 : 4500);
    return () => window.clearTimeout(timer);
  }, [phase, fed, pending]);

  return (
    <>
      <div role="status" aria-atomic="true">
        <OnboardingHeading title={fed ? `You fed ${frog}!` : pending ? 'Here it comes!' : prompt} />
      </div>
      <div className={styles.guide}>
        <PondBloom phase={fed ? 'caught' : phase} />
        {!fed && !pending && phase === 'rest' && (
          <button
            type="button"
            aria-label="Take another breath"
            title="Take another breath"
            className="absolute right-0 grid size-11 place-items-center rounded-full bg-primary/10 text-primary active:bg-primary/20"
            onClick={() => setPhase('inhale')}
          >
            <RotateCcw aria-hidden className="size-5" strokeWidth={2.5} />
          </button>
        )}
      </div>
    </>
  );
}
