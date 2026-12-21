'use client';

import { createContext, useContext, useEffect, useRef, useState, useLayoutEffect, type ReactNode } from 'react';
import { preload } from 'react-dom';
import { usePathname } from 'next/navigation';
import { useFrogTongue } from '@/hooks/useFrogTongue';
import { CatchOverlay } from './CatchOverlay';
import pond from './FirstPond.module.css';
import { cn } from '@/lib/utils';
import Fly from '@/components/ui/fly';
import { FLY_RIVE_ASSET_URL, preloadGiftFile } from '@/lib/riveLoader';
import Frog, {
  type FrogHandle,
} from '@/components/ui/frog';
import { FirstPond, PondWordmark } from './FirstPond';
import { useMediaQuery } from '@/hooks/useMediaQuery';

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

// The layout owns the Rive canvas and its catch animation across both routes.
export function AuthSplitScene({ children }: { children: ReactNode }) {
  preload(FLY_RIVE_ASSET_URL, { as: 'fetch', crossOrigin: 'anonymous' });
  const pathname = usePathname();
  const main = useRef<HTMLElement>(null);
  const frogRef = useRef<FrogHandle>(null);
  const frogBoxRef = useRef<HTMLDivElement>(null);
  const flyRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [frogReady, setFrogReady] = useState(false);
  const [flyReady, setFlyReady] = useState(false);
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
    if (!frogReady || !flyReady || !flyRefs.current[FLY_KEY] || catchState.grab) {
      await finish();
      return;
    }
    await catchState.triggerTongue({ key: FLY_KEY, completed: false, onPersist: finish });
  };
  const isTablet = useMediaQuery('(min-width: 768px)');
  const short = useMediaQuery('(max-width: 767px) and (max-height: 700px)');
  const narrow = useMediaQuery('(max-width: 374px)');
  const compact = useMediaQuery('(max-width: 1023px) and (max-height: 810px), (max-height: 640px)');
  const frogWidth = short ? 198 : narrow ? 224 : compact ? 244 : isTablet ? 350 : 266;
  const flySize = short ? 56 : compact ? 68 : isTablet ? 90 : 78;
  const returning = pathname !== '/welcome';
  useEffect(() => {
    if (!returning) void preloadGiftFile();
  }, [returning]);
  useEffect(() => {
    if (!returning || !frogReady || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const greeting = window.setTimeout(() => frogRef.current?.fireEmote('loveShy', { soft: true }), 500);
    return () => window.clearTimeout(greeting);
  }, [returning, frogReady]);
  return (
    <main ref={main} className={cn(pond.pond, pond.welcome, returning && pond.login, 'no-scrollbar fixed inset-0 isolate overflow-x-hidden overflow-y-auto')}>
      <FirstPond scene={returning ? 'login' : 'welcome'} />
      <div className={pond.brand}>
        <PondWordmark />
      </div>
      <div className={pond.cast}>
        {departing !== pathname && !catchState.visuallyDone.has(FLY_KEY) && (
          <div aria-hidden data-pond-fly className={pond.flight}>
            <div className={pond.hover}>
              <div ref={el => { flyRefs.current[FLY_KEY] = el; }} className={pond.fly} data-ready={flyReady}>
                <div className={pond.wings}>
                  <Fly size={flySize} interactive={false} onFirstFrame={() => setFlyReady(true)} />
                </div>
              </div>
            </div>
          </div>
        )}
        <div className="absolute inset-x-0 top-[var(--seat)] flex -translate-y-[97%] justify-center">
          <div data-pond-frog ref={frogBoxRef} className="translate-y-[13px] short:translate-y-[8px]">
            <Frog
              ref={frogRef}
              mouthOpen={!!catchState.grab}
              mouthOffset="auto"
              indices={{ skin: 0, hat: 0, body: 0, hand_item: 0 }}
              ambientBreathing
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
      <CatchOverlay catchState={catchState} flySize={flySize} mirror={returning} />
    </main>
  );
}
