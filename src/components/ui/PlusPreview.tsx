'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useReducedMotion } from 'framer-motion';
import { mutate } from 'swr';
import confetti from 'canvas-confetti';
import { useAuth } from '@/components/auth/AuthContext';
import { PlusUpgradeModal } from '@/components/ui/PlusUpgradeModal';
import { mutateInventoryCaches } from '@/hooks/useInventory';
import { postPlusPreview, usePlusPreview } from '@/hooks/usePlusPreview';
import { hapticCelebrate } from '@/lib/haptics';
import { playPlusWelcome } from '@/lib/catchSounds';
import {
  holdAutoPopups,
  releaseAutoPopups,
  useAutoPopupHold,
  whenScreenIsFree,
} from '@/lib/popupGate';
import { useUIStore } from '@/lib/uiStore';

const START_HOLD = 'plus-preview-start';
const SHOW_DELAY_MS = 2500;

function refreshPlusState() {
  void mutate(() => true);
  mutateInventoryCaches();
}

function PlusPreviewTriggers({ onStarted }: { onStarted: (endsAt: string) => void }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const preview = usePlusPreview();
  const phase = preview?.phase ?? 'none';
  const loaded = !!preview;
  const fromPush = searchParams.get('plus') === 'preview';
  const started = useRef(false);
  const endShown = useRef(false);
  const wasActive = useRef(false);

  useEffect(() => {
    if (!user || phase !== 'eligible' || pathname !== '/') return;
    return whenScreenIsFree(
      () => {
        if (started.current) return;
        started.current = true;
        holdAutoPopups(START_HOLD);
        void postPlusPreview('start', user.uid).then((payload) => {
          releaseAutoPopups(START_HOLD, 0);
          const next = payload?.preview;
          if (next?.phase !== 'active' || !next.endsAt) return;
          refreshPlusState();
          onStarted(next.endsAt);
        });
      },
      { initialDelayMs: SHOW_DELAY_MS },
    );
  }, [user, phase, pathname, onStarted]);

  useEffect(() => {
    if (phase === 'active') wasActive.current = true;
    if (phase !== 'ended') return;
    if (wasActive.current) {
      wasActive.current = false;
      refreshPlusState();
    }
    if (!user || pathname !== '/') return;
    return whenScreenIsFree(
      () => {
        if (endShown.current) return;
        endShown.current = true;
        useUIStore.getState().setPremiumModalOpen(true, 'plus_preview_ended');
        void postPlusPreview('end_seen', user.uid).then(() => mutate('/api/user'));
      },
      { initialDelayMs: SHOW_DELAY_MS },
    );
  }, [user, phase, pathname]);

  useEffect(() => {
    if (!fromPush || !user || !loaded) return;
    const clearLink = () => {
      const url = new URL(window.location.href);
      url.searchParams.delete('plus');
      window.history.replaceState(window.history.state, '', url);
    };
    if (phase !== 'active' && phase !== 'offer') return clearLink();
    // Removing the query first would trigger effect cleanup and cancel the wait.
    return whenScreenIsFree(() => {
      useUIStore.getState().setPremiumModalOpen(true, 'plus_preview_push');
      clearLink();
    }, { initialDelayMs: 400 });
  }, [fromPush, user, phase, loaded]);

  return null;
}

export function PlusPreviewHost() {
  const [endsAt, setEndsAt] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [onStarted] = useState(() => (next: string) => {
    setEndsAt(next);
    setOpen(true);
  });
  return (
    <>
      <Suspense fallback={null}>
        <PlusPreviewTriggers onStarted={onStarted} />
      </Suspense>
      <PlusPreviewIntro open={open} endsAt={endsAt} onClose={() => setOpen(false)} />
    </>
  );
}

export function PlusPreviewIntro({
  frogName,
  open,
  endsAt,
  onClose,
}: {
  frogName?: string;
  open: boolean;
  endsAt: string | null;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();
  useAutoPopupHold('plus-preview', open);
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      hapticCelebrate();
      playPlusWelcome();
      if (!reduceMotion) confetti({
        particleCount: 70, spread: 78, startVelocity: 36,
        origin: { y: 0.28 }, zIndex: 10020,
        colors: ['#ffda57', '#fff4b8', '#aadb61', '#ffffff'],
        disableForReducedMotion: true,
      });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [open, reduceMotion]);

  return (
    <PlusUpgradeModal open={open} onClose={onClose} placement="plus_preview_intro" frogName={frogName} introEndsAt={endsAt} />
  );
}
