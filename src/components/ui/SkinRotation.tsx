'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/auth/AuthContext';
import { cn } from '@/lib/utils';
import { hapticTick } from '@/lib/haptics';
import { Icon } from '@/components/ui/Icon';
import { HEADER_CONTROL_ICON_BUTTON } from '@/components/ui/MobileHeaderActions';
import { ROTATION_INTERVAL_MS, isRotationInterval } from '@/lib/skins/styleShuffle';
import {
  labelForInterval,
  openStyleShuffle,
  rotateOnce,
  useShuffleInterval,
} from '@/lib/skins/styleShuffleClient';
import { deferred } from '@/lib/deferred';

const StyleShuffleSheet = deferred(() => import('@/components/ui/skins/StyleShuffleSheet').then((m) => m.StyleShuffleSheet), { host: true });

const LEGACY_STORAGE_KEY = 'skinRotationInterval';
const AUTO_CHECK_MS = 15 * 60 * 1000;

const SHUFFLE_ICON_ON_DARK = cn(
  'dark:[&_path:nth-child(1)]:fill-[#57a851]',
  'dark:[&_path:nth-child(2)]:fill-[#cfd8d1] dark:[&_path:nth-child(2)]:stroke-[#7d8a80]',
  'dark:[&_path:nth-child(3)]:fill-[#2c7a2a]',
  'dark:[&_path:nth-child(4)]:fill-[#4a564d]',
);

export function SkinRotationRow() {
  const { value } = useShuffleInterval();

  return (
    <button
      type="button"
      onClick={() => openStyleShuffle('settings')}
      aria-haspopup="dialog"
      className="w-full flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-accent/50 text-left"
    >
      <div className="h-9 w-9 flex items-center justify-center shrink-0">
        <Icon name="shuffle" className="w-10 h-10" />
      </div>
      <span className="flex-1 text-sm font-bold truncate">Style Shuffle</span>
      <span className="text-xs font-bold text-muted-foreground">
        {labelForInterval(value)}
      </span>
      <ChevronRight aria-hidden className="w-4 h-4 text-muted-foreground" />
    </button>
  );
}

export function StyleShuffleHeaderButton({
  className,
}: {
  className?: string;
}) {
  const pathname = usePathname();
  const { eligible, loaded } = useShuffleInterval();
  const [spinning, setSpinning] = useState(false);
  const [ring, setRing] = useState(false);
  const [ringKey, setRingKey] = useState(0);
  const stopRequested = useRef(false);
  const failsafeRef = useRef<number | null>(null);

  useEffect(() => {
    const onStart = () => {
      stopRequested.current = false;
      if (failsafeRef.current) window.clearTimeout(failsafeRef.current);
      setSpinning(true);
    };
    const onEnd = () => {
      stopRequested.current = true;
      if (failsafeRef.current) window.clearTimeout(failsafeRef.current);
      failsafeRef.current = window.setTimeout(() => setSpinning(false), 1600);
    };
    const onSwap = () => {
      setRing(true);
      setRingKey((k) => k + 1);
    };
    window.addEventListener('style-shuffle-start', onStart);
    window.addEventListener('style-shuffle-end', onEnd);
    window.addEventListener('style-shuffle-swap', onSwap);
    return () => {
      window.removeEventListener('style-shuffle-start', onStart);
      window.removeEventListener('style-shuffle-end', onEnd);
      window.removeEventListener('style-shuffle-swap', onSwap);
      if (failsafeRef.current) window.clearTimeout(failsafeRef.current);
    };
  }, []);

  // Nothing to shuffle between yet — don't spend a header slot on a control
  // that can't do anything. It appears on its own once a 2nd piece is owned.
  if (loaded && !eligible) return null;
  if (pathname?.startsWith('/wardrobe') || pathname?.startsWith('/shop')) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => openStyleShuffle('header')}
        aria-label="Style Shuffle"
        aria-haspopup="dialog"
        className={cn(
          HEADER_CONTROL_ICON_BUTTON,
          'relative hover:bg-accent/50',
          className,
        )}
      >
        {ring && (
          <span
            key={ringKey}
            onAnimationEnd={() => setRing(false)}
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#447d3f] [animation:shuffle-ping_0.9s_cubic-bezier(0,0,0.2,1)_both] motion-reduce:hidden"
          />
        )}
        <span
          className={cn(
            'flex items-center justify-center will-change-transform',
            spinning &&
              '[animation:spin_0.7s_linear_infinite] motion-reduce:[animation:none]',
          )}
          onAnimationIteration={() => {
            if (stopRequested.current) {
              if (failsafeRef.current) window.clearTimeout(failsafeRef.current);
              setSpinning(false);
            }
          }}
        >
          <Icon name="shuffle" className={cn('h-7 w-7', SHUFFLE_ICON_ON_DARK)} />
        </span>
      </button>
    </>
  );
}

export function StyleShuffleClosetButton() {
  const { eligible, loaded } = useShuffleInterval();
  if (!loaded || !eligible) return null;
  return (
    <button
      type="button"
      data-hint="wardrobe-shuffle"
      aria-haspopup="dialog"
      aria-label="Style Shuffle"
      title="Style Shuffle"
      onClick={() => {
        hapticTick();
        openStyleShuffle('closet');
      }}
      className="grid h-11 w-11 place-items-center rounded-full border border-border/60 bg-background/90 text-foreground shadow-sm backdrop-blur-md transition-[background-color,transform] hover:bg-background active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
    >
      <Icon name="shuffle" className={cn('h-7 w-7', SHUFFLE_ICON_ON_DARK)} />
    </button>
  );
}

export function GlobalSkinRotation() {
  const { user } = useAuth();
  const { value: interval, setValue, refresh } = useShuffleInterval();
  const migratedRef = useRef(false);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (!user || migratedRef.current) return;
    migratedRef.current = true;
    let legacy: string | null = null;
    try {
      legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    } catch {}
    if (!isRotationInterval(legacy) || legacy === 'disabled') return;
    void setValue(legacy).then((ok) => {
      if (!ok) return;
      try {
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      } catch {}
    });
  }, [user, setValue]);

  useEffect(() => {
    if (!user || interval === 'disabled') return;

    const check = async () => {
      if (inFlightRef.current || document.visibilityState !== 'visible') return;
      inFlightRef.current = true;
      try {
        const result = await rotateOnce({ auto: true });
        if (!result.shuffled) return;
        void refresh();
      } finally {
        inFlightRef.current = false;
      }
    };

    void check();
    const timer = window.setInterval(
      () => void check(),
      Math.min(AUTO_CHECK_MS, ROTATION_INTERVAL_MS[interval]),
    );
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user, interval, refresh]);

  return <StyleShuffleSheet />;
}
