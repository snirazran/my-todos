'use client';

import React, {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  Alignment,
  EventType,
  Fit,
  Layout,
  useRive,
  useViewModel,
  useViewModelInstance,
  useViewModelInstanceTrigger,
} from '@rive-app/react-canvas-lite';
import { useRiveAsset } from '@/hooks/useRiveAsset';
import { useRiveVisibility } from '@/hooks/useRiveVisibility';
import { useRiveIdlePause } from '@/lib/riveIdlePause';
import { registerPokeable } from '@/lib/frogEmotes';
import { hapticTick } from '@/lib/haptics';
import {
  getMerchantFile,
  MERCHANT_RIVE_ASSET_URL,
  preloadMerchantFile,
  riveDevicePixelRatio,
} from '@/lib/riveLoader';

const LAYOUT = new Layout({ fit: Fit.Contain, alignment: Alignment.BottomCenter });
const ARTBOARD = 'main';
const STATE_MACHINE = 'State Machine 1';
const ARTBOARD_ASPECT = 121 / 175;
const JUMP_HEADROOM = 0.3;
const MERCHANT_ASPECT = 1 / (ARTBOARD_ASPECT * (1 + JUMP_HEADROOM));
const PENDING_TTL_MS: Record<MerchantGesture, number> = {
  breathing: 500,
  interact: 1500,
  present: 3000,
  purchase: 10000,
};
const HIT_TOLERANCE_PX = 6;
const HIT_MIN_ALPHA = 8;
const BREATH_AFTER_MS = 8000;
const SETTLE_MS = 160;

export type MerchantGesture = 'breathing' | 'interact' | 'present' | 'purchase';
type MerchantState = MerchantGesture | 'enter' | 'idle';

export interface MerchantFrogHandle {
  interact: () => boolean;
  present: () => void;
  purchase: () => void;
}

interface MerchantFrogProps {
  width: number | string;
  className?: string;
  pokeable?: boolean;
  onEntered?: () => void;
  onPoke?: () => void;
}

const MerchantFrog = memo(
  forwardRef<MerchantFrogHandle, MerchantFrogProps>(function MerchantFrog(
    { width, className, pokeable = true, onEntered, onPoke },
    ref,
  ) {
    const wrapperRef = useRef<HTMLDivElement | null>(null);
    const [file, setFile] = useState(getMerchantFile);
    const [fileFailed, setFileFailed] = useState(false);
    useEffect(() => {
      if (file) return;
      let alive = true;
      void preloadMerchantFile().then((loaded) => {
        if (!alive) return;
        if (loaded) setFile(loaded);
        else setFileFailed(true);
      });
      return () => {
        alive = false;
      };
    }, [file]);
    const riveUrl = useRiveAsset(MERCHANT_RIVE_ASSET_URL);
    const fallbackSrc = !file && fileFailed ? riveUrl || undefined : undefined;

    const { rive, RiveComponent } = useRive(
      {
        ...(file ? { riveFile: file } : { src: fallbackSrc }),
        artboard: ARTBOARD,
        stateMachines: STATE_MACHINE,
        autoplay: true,
        autoBind: true,
        layout: LAYOUT,
      },
      { shouldUseIntersectionObserver: false },
    );

    const [awake, setAwake] = useState(true);
    useRiveVisibility(rive, wrapperRef, awake, 'merchant');

    const viewModel = useViewModel(rive, { useDefault: true });
    const viewModelInstance = useViewModelInstance(viewModel, {
      useDefault: true,
      rive,
    });
    const { trigger: triggerBreathing } = useViewModelInstanceTrigger(
      'breathing',
      viewModelInstance,
    );
    const { trigger: triggerInteract } = useViewModelInstanceTrigger(
      'interact',
      viewModelInstance,
    );
    const { trigger: triggerPresent } = useViewModelInstanceTrigger(
      'present',
      viewModelInstance,
    );
    const { trigger: triggerPurchase } = useViewModelInstanceTrigger(
      'purchase',
      viewModelInstance,
    );

    const [ready, setReady] = useState(false);
    const readyRef = useRef(false);
    const onEnteredRef = useRef(onEntered);
    onEnteredRef.current = onEntered;
    const onPokeRef = useRef(onPoke);
    onPokeRef.current = onPoke;
    useEffect(() => {
      if (!rive || readyRef.current) return;
      let second = 0;
      const first = requestAnimationFrame(() => {
        second = requestAnimationFrame(() => {
          readyRef.current = true;
          setReady(true);
        });
      });
      return () => {
        cancelAnimationFrame(first);
        cancelAnimationFrame(second);
      };
    }, [rive]);

    useEffect(() => {
      if (!rive) return;
      const el = wrapperRef.current;
      if (!el) return;
      const resize = () => {
        const canvas = el.querySelector('canvas');
        if (!(canvas instanceof HTMLCanvasElement)) return;
        const dpr = riveDevicePixelRatio();
        const w = Math.round(el.clientWidth * dpr);
        const h = Math.round(el.clientHeight * dpr);
        if (!w || !h) return;
        canvas.style.width = `${el.clientWidth}px`;
        canvas.style.height = `${el.clientHeight}px`;
        if (canvas.width === w && canvas.height === h) return;
        canvas.width = w;
        canvas.height = h;
        rive.resizeToCanvas();
        rive.drawFrame();
      };
      resize();
      const raf = requestAnimationFrame(resize);
      const observer = new ResizeObserver(() => resize());
      observer.observe(el);
      return () => {
        cancelAnimationFrame(raf);
        observer.disconnect();
      };
    }, [rive]);

    const stateRef = useRef<MerchantState>('enter');
    const enteredRef = useRef(false);
    const breathedRef = useRef(false);
    const pendingRef = useRef<{ gesture: MerchantGesture; at: number } | null>(null);
    const restTimerRef = useRef(0);
    const breathTimerRef = useRef(0);

    const canAnimate = () =>
      !!rive && readyRef.current && rive.isPlaying && !useRiveIdlePause.getState().idle;

    const play = (gesture: MerchantGesture) => {
      pendingRef.current = null;
      stateRef.current = gesture;
      setAwake(true);
      window.clearTimeout(restTimerRef.current);
      window.clearTimeout(breathTimerRef.current);
      if (gesture === 'breathing') triggerBreathing();
      else if (gesture === 'interact') triggerInteract();
      else if (gesture === 'present') triggerPresent();
      else triggerPurchase();
    };

    const request = (gesture: MerchantGesture) => {
      if (canAnimate()) {
        play(gesture);
        return;
      }
      if (pendingRef.current?.gesture === 'purchase') return;
      pendingRef.current = { gesture, at: performance.now() };
      setAwake(true);
    };

    const flush = () => {
      const pending = pendingRef.current;
      if (!pending) return;
      if (performance.now() - pending.at > PENDING_TTL_MS[pending.gesture]) pendingRef.current = null;
      else if (canAnimate()) play(pending.gesture);
    };

    const flushRef = useRef(flush);
    flushRef.current = flush;

    const rest = () => {
      stateRef.current = 'idle';
      window.setTimeout(() => flushRef.current(), 0);
      window.clearTimeout(restTimerRef.current);
      restTimerRef.current = window.setTimeout(() => {
        if (stateRef.current === 'idle' && !pendingRef.current) setAwake(false);
      }, SETTLE_MS);
      window.clearTimeout(breathTimerRef.current);
      if (!breathedRef.current) {
        breathTimerRef.current = window.setTimeout(() => {
          if (stateRef.current !== 'idle') return;
          breathedRef.current = true;
          request('breathing');
        }, BREATH_AFTER_MS);
      }
      if (enteredRef.current) return;
      enteredRef.current = true;
      onEnteredRef.current?.();
    };
    const restRef = useRef(rest);
    restRef.current = rest;

    useEffect(() => {
      if (!rive) return;
      const onStateChange = (event: { data?: unknown }) => {
        if (Array.isArray(event.data) && event.data.includes('idle')) restRef.current();
      };
      let frame = 0;
      const onPlay = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => flushRef.current());
        });
      };
      rive.on(EventType.StateChange, onStateChange);
      rive.on(EventType.Play, onPlay);
      return () => {
        rive.off(EventType.StateChange, onStateChange);
        rive.off(EventType.Play, onPlay);
        cancelAnimationFrame(frame);
        window.clearTimeout(restTimerRef.current);
        window.clearTimeout(breathTimerRef.current);
      };
    }, [rive]);

    useEffect(() => {
      if (ready) flushRef.current();
    }, [ready]);

    const interact = () => {
      if (stateRef.current === 'breathing') pendingRef.current = { gesture: 'interact', at: performance.now() };
      else if (stateRef.current === 'idle') request('interact');
      else return false;
      return true;
    };

    const interactRef = useRef(interact);
    interactRef.current = interact;

    const hitTest = useCallback((clientX: number, clientY: number) => {
      const canvas = wrapperRef.current?.querySelector('canvas');
      if (!canvas) return false;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      const sx = canvas.width / rect.width;
      const sy = canvas.height / rect.height;
      const cx = Math.round((clientX - rect.left) * sx);
      const cy = Math.round((clientY - rect.top) * sy);
      const rx = Math.max(1, Math.round(HIT_TOLERANCE_PX * sx));
      const ry = Math.max(1, Math.round(HIT_TOLERANCE_PX * sy));
      const x0 = Math.max(0, cx - rx);
      const y0 = Math.max(0, cy - ry);
      const x1 = Math.min(canvas.width, cx + rx + 1);
      const y1 = Math.min(canvas.height, cy + ry + 1);
      if (x1 <= x0 || y1 <= y0) return false;
      try {
        const ctx = canvas.getContext('2d');
        if (!ctx) return true;
        const { data } = ctx.getImageData(x0, y0, x1 - x0, y1 - y0);
        for (let i = 3; i < data.length; i += 4) {
          if (data[i] > HIT_MIN_ALPHA) return true;
        }
        return false;
      } catch {
        return true;
      }
    }, []);

    useEffect(() => {
      if (!pokeable) return;
      return registerPokeable({
        element: () => wrapperRef.current,
        hitTest,
        poke: () => {
          hapticTick();
          if (interactRef.current()) onPokeRef.current?.();
        },
      });
    }, [pokeable, hitTest]);

    useImperativeHandle(ref, () => ({
      interact,
      present: () => request('present'),
      purchase: () => request('purchase'),
    }));

    return (
      <div
        ref={wrapperRef}
        className={className}
        style={{ width, aspectRatio: MERCHANT_ASPECT, position: 'relative' }}
      >
        {(file || fallbackSrc) && (
          <RiveComponent
            style={{
              width: '100%',
              height: '100%',
              display: 'block',
              opacity: ready ? 1 : 0,
              transition: 'opacity 150ms ease-out',
            }}
          />
        )}
      </div>
    );
  }),
);

export default MerchantFrog;
