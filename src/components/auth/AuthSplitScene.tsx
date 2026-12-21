'use client';

import { createContext, useContext, useRef, useState, useLayoutEffect, type RefCallback, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useFrogTongue } from '@/hooks/useFrogTongue';
import { CatchOverlay } from './CatchOverlay';
import pond from './FirstPond.module.css';
import { cn } from '@/lib/utils';
import dynamic from 'next/dynamic';
import Frog, {
  type FrogHandle,
} from '@/components/ui/frog';
import { FirstPond, PondWordmark } from './FirstPond';
import { useMediaQuery } from '@/hooks/useMediaQuery';

const Fly = dynamic(() => import('@/components/ui/fly'), { ssr: false });

type SceneControls = {
  frogReady: boolean;
  catchFly: (onPersist: () => Promise<void> | void, leaving?: boolean) => Promise<void>;
};

const Scene = createContext<SceneControls | null>(null);
const FLY_KEY = 'pond-fly';

export function useAuthPond() {
  const scene = useContext(Scene);
  if (!scene) throw new Error('The frog needs the pond layout.');
  return scene;
}

function PondFly({ flyRef }: { flyRef: RefCallback<HTMLDivElement> }) {
  const [arrived, setArrived] = useState(false);
  return (
    <div
      aria-hidden
      data-pond-fly
      className={`absolute left-1/2 top-[36%] z-10 -translate-x-1/2 short:top-[33%] ${arrived ? 'auth-fly-drift' : 'auth-fly-arrive'}`}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget && event.animationName === 'auth-fly-arrive') setArrived(true);
      }}
    >
      <div ref={flyRef}>
        <Fly size={52} interactive={false} />
      </div>
    </div>
  );
}

// The layout owns the Rive canvas and its catch animation across both routes.
export function AuthSplitScene({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const main = useRef<HTMLElement>(null);
  const frogRef = useRef<FrogHandle>(null);
  const frogBoxRef = useRef<HTMLDivElement>(null);
  const flyRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [frogReady, setFrogReady] = useState(false);
  const [departing, setDeparting] = useState<string | null>(null);
  const catchState = useFrogTongue({
    frogRef, frogBoxRef, flyRefs, trackMovingTarget: true,
    durationMs: 1040, originYOffset: 0, keepTargetHiddenUntilPersist: true,
    reactAfterSwallow: true, allowCameraFollow: false,
  });
  useLayoutEffect(() => {
    main.current?.scrollTo({ top: 0 });
  }, [pathname]);

  const catchFly: SceneControls['catchFly'] = async (onPersist, leaving = false) => {
    // A document navigation can take much longer than the swallow animation.
    const finish = async () => {
      if (leaving) setDeparting(pathname);
      try {
        await onPersist();
      } catch (error) {
        setDeparting(null);
        throw error;
      }
    };
    if (!flyRefs.current[FLY_KEY] || catchState.grab) {
      await finish();
      return;
    }
    await catchState.triggerTongue({ key: FLY_KEY, completed: false, onPersist: finish });
  };
  const isTablet = useMediaQuery('(min-width: 768px)');
  const short = useMediaQuery('(max-width: 767px) and (max-height: 700px)');
  const frogWidth = isTablet ? 350 : short ? 210 : 284;
  return (
    <main ref={main} className={cn(pond.pond, pond.welcome, pathname === '/login' && pond.login, 'fixed inset-0 isolate overflow-x-hidden overflow-y-auto')}>
      <div className={pond.light} />
      <div className="absolute inset-x-0 top-[calc(5svh+env(safe-area-inset-top))] z-10 flex justify-center short:top-[calc(3svh+env(safe-area-inset-top))] lg:right-1/2 lg:top-[14svh]">
        <PondWordmark />
      </div>
      <div className={pond.cast}>
        <FirstPond />
        <div className="pointer-events-none absolute inset-x-0 top-[calc(var(--seat)_-_var(--hero-height))] flex justify-center lg:right-1/2">
          {departing !== pathname && !catchState.visuallyDone.has(FLY_KEY) && <PondFly flyRef={(el) => { flyRefs.current[FLY_KEY] = el; }} />}
          <div data-pond-frog ref={frogBoxRef} className="translate-y-[13px] short:translate-y-[8px]">
            <Frog
              ref={frogRef}
              mouthOpen={!!catchState.grab}
              mouthOffset="auto"
              indices={{ skin: 0, hat: 0, body: 0, hand_item: 0 }}
              placeholder
              ambientBreathing={false}
              pokeable={false}
              onDressed={() => setFrogReady(true)}
              width={frogWidth}
              height={Math.round(frogWidth * 1.125)}
            />
          </div>
        </div>
      </div>
      <div className="relative flex min-h-full flex-col items-center lg:pl-[50%]">
        <Scene.Provider value={{ frogReady, catchFly }}>{children}</Scene.Provider>
      </div>
      <CatchOverlay catchState={catchState} flySize={52} />
    </main>
  );
}
