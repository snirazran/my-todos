import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  EventType,
  useRive,
  useStateMachineInput,
  Layout,
  Fit,
  Alignment,
  useViewModel,
  useViewModelInstance,
  useViewModelInstanceBoolean,
  useViewModelInstanceNumber,
  useViewModelInstanceTrigger,
} from '@rive-app/react-canvas-lite';
import { useRiveAsset } from '@/hooks/useRiveAsset';
import { useRiveVisibility } from '@/hooks/useRiveVisibility';
import { getGiftFile, preloadGiftFile, riveDevicePixelRatio } from '@/lib/riveLoader';
import { useRiveIdlePause } from '@/lib/riveIdlePause';

// Define layout outside component to maintain reference stability
const RIVE_LAYOUT = new Layout({
  fit: Fit.Contain,
  alignment: Alignment.Center,
});

const shakeVariants = {
  idle: { x: 0, rotate: 0 },
  shaking: { x: 0, rotate: 0 },
  revealed: { x: 0, rotate: 0 },
};

// Ambient rhythm for the one-shot boxShake/boxJump triggers: mostly short
// irregular gaps with the occasional longer still moment.
const nextNudgeDelayMs = () =>
  Math.random() < 0.25
    ? 4500 + Math.random() * 3000
    : 1800 + Math.random() * 2200;

const nextEagerNudgeDelayMs = () => 1100 + Math.random() * 700;

// --- FIXED: Removed all delay logic, just simple rendering ---
export const GiftRive = React.memo(
  ({
    width,
    height,
    className,
    triggerOpen,
    isMilestone = false,
    paused = false,
    color = 0,
    ambient = 'shake',
    eager = false,
    onReady,
    onOpenStart,
    oversample = 1,
  }: {
    width?: number;
    height?: number;
    className?: string;
    triggerOpen?: boolean;
    isMilestone?: boolean;
    paused?: boolean;
    color?: number;
    /** Which one-shot the ambient scheduler fires every few seconds. */
    ambient?: 'shake' | 'jump';
    eager?: boolean;
    /** Legacy raw-animation override — ignored. The state machine drives all
     *  motion now via the ambient boxShake/boxJump triggers. */
    animation?: string;
    onReady?: () => void;
    onOpenStart?: () => void;
    oversample?: number;
  }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [giftFile, setGiftFile] = useState(getGiftFile);
    const [giftFileFailed, setGiftFileFailed] = useState(false);
    useEffect(() => {
      if (giftFile) return;
      let alive = true;
      void preloadGiftFile().then((loaded) => {
        if (!alive) return;
        if (loaded) setGiftFile(loaded);
        else setGiftFileFailed(true);
      });
      return () => {
        alive = false;
      };
    }, [giftFile]);
    const riveUrl = useRiveAsset('/idle_gift.riv');
    const fallbackSrc = !giftFile && giftFileFailed ? riveUrl || undefined : undefined;
    const hasSource = !!giftFile || !!fallbackSrc;
    const { rive, RiveComponent } = useRive({
      ...(giftFile ? { riveFile: giftFile } : { src: fallbackSrc }),
      stateMachines: 'State Machine 1',
      autoplay: true,
      autoBind: true,
      layout: RIVE_LAYOUT,
    });

    const onReadyRef = useRef(onReady);
    onReadyRef.current = onReady;
    useEffect(() => {
      if (rive) onReadyRef.current?.();
    }, [rive]);

    const [shaking, setShaking] = useState(false);
    const onOpenStartRef = useRef(onOpenStart);
    onOpenStartRef.current = onOpenStart;
    useEffect(() => {
      if (!rive) return;
      const onStateChange = (event: { data?: unknown }) => {
        const states = Array.isArray(event.data) ? (event.data as string[]) : [];
        if (states.includes('box_open')) onOpenStartRef.current?.();
        if (states.includes('box_shake')) setShaking(true);
        else if (states.length > 0) setShaking(false);
      };
      rive.on(EventType.StateChange, onStateChange);
      return () => rive.off(EventType.StateChange, onStateChange);
    }, [rive]);

    useRiveVisibility(rive, containerRef, !paused, 'gift');

    const viewModel = useViewModel(rive, { useDefault: true });
    const viewModelInstance = useViewModelInstance(viewModel, {
      useDefault: true,
      rive,
    });
    const colorBinding = useViewModelInstanceNumber('color', viewModelInstance);
    const isMilestoneBinding = useViewModelInstanceBoolean(
      'isMilestone',
      viewModelInstance,
    );
    const legacyIsMilestoneBinding = useViewModelInstanceBoolean(
      'is_mile_stone',
      viewModelInstance,
    );
    const startOpenBinding = useViewModelInstanceTrigger(
      'startBoxOpen',
      viewModelInstance,
    );
    const legacyStartOpenBinding = useViewModelInstanceTrigger(
      'start_box_open',
      viewModelInstance,
    );
    const { trigger: triggerBoxShake } = useViewModelInstanceTrigger(
      'boxShake',
      viewModelInstance,
    );
    const { trigger: triggerBoxJump } = useViewModelInstanceTrigger(
      'boxJump',
      viewModelInstance,
    );

    /* ---- ambient motion: a one-shot shake or jump every few seconds;
       between nudges the state machine settles on the static idle pose ---- */
    useEffect(() => {
      if (paused || triggerOpen) return;
      let t = 0;
      const schedule = () => {
        t = window.setTimeout(() => {
          if (rive?.isPlaying && !useRiveIdlePause.getState().idle) {
            if (ambient === 'jump') triggerBoxJump();
            else triggerBoxShake();
          }
          schedule();
        }, eager ? nextEagerNudgeDelayMs() : nextNudgeDelayMs());
      };
      schedule();
      return () => window.clearTimeout(t);
    }, [rive, paused, triggerOpen, ambient, eager, triggerBoxShake, triggerBoxJump]);

    useEffect(() => {
      if (!rive) return;
      const el = containerRef.current;
      if (!el) return;
      // Size the backing store from the layout box (like <Fly/>):
      // resizeDrawingSurfaceToCanvas measures the transformed rect, which
      // skews the resolution inside rotated/scaled wrappers.
      let freezeAfterResize: number | undefined;
      const resize = () => {
        const canvas = el.querySelector('canvas');
        if (!(canvas instanceof HTMLCanvasElement)) return;
        const dpr = riveDevicePixelRatio() * Math.max(1, oversample);
        const width = Math.round(el.clientWidth * dpr);
        const height = Math.round(el.clientHeight * dpr);
        if (!width || !height) return;
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
          rive.resizeToCanvas();
          rive.drawFrame();
        }
        // A resize clears the canvas. Give a paused gift a frame to repaint.
        if (paused && (!rive.isPlaying || freezeAfterResize !== undefined)) {
          if (!rive.isPlaying) rive.play();
          window.clearTimeout(freezeAfterResize);
          freezeAfterResize = window.setTimeout(() => {
            rive.pause();
            freezeAfterResize = undefined;
          }, 100);
        }
      };
      resize();
      const raf = requestAnimationFrame(resize);
      const observer = new ResizeObserver(() => resize());
      observer.observe(el);
      return () => {
        window.clearTimeout(freezeAfterResize);
        cancelAnimationFrame(raf);
        observer.disconnect();
      };
    }, [rive, oversample, paused]);

    const startOpenInput = useStateMachineInput(
      rive,
      'State Machine 1',
      'start_box_open'
    );

    const isMileStoneInput = useStateMachineInput(
      rive,
      'State Machine 1',
      'is_mile_stone'
    );

    // Query a fresh input every time. Rive invalidates input objects during reset.
    const applyColor = React.useCallback(() => {
      if (!rive || typeof color !== 'number') return;
      if (colorBinding.value !== null) {
        colorBinding.setValue(color);
      }
      try {
        const inputs = rive.stateMachineInputs('State Machine 1');
        const colorInput = inputs?.find((i) => i.name === 'color');
        if (colorInput) colorInput.value = color;
      } catch {
        // Rive can briefly invalidate inputs while canvases mount/reset.
      }
    }, [color, colorBinding, rive]);

    useEffect(() => {
      applyColor();
      const raf = requestAnimationFrame(applyColor);
      const timers = [50, 150, 300].map((ms) => setTimeout(applyColor, ms));
      return () => {
        cancelAnimationFrame(raf);
        timers.forEach(clearTimeout);
      };
    }, [applyColor]);

    useEffect(() => {
      if (!rive) return;
      if (!paused) {
        if (!rive.isPlaying) rive.play();
        return;
      }
      rive.play();
      applyColor();
      const raf = requestAnimationFrame(applyColor);
      const timers = [50, 120].map((ms) => setTimeout(applyColor, ms));
      const freeze = setTimeout(() => rive.pause(), 180);
      return () => {
        cancelAnimationFrame(raf);
        timers.forEach(clearTimeout);
        clearTimeout(freeze);
      };
    }, [rive, paused, applyColor]);

    useEffect(() => {
      if (!isMilestone) return;

      const timer = setTimeout(() => {
        if (isMilestoneBinding.value !== null) {
          isMilestoneBinding.setValue(true);
        }
        if (legacyIsMilestoneBinding.value !== null) {
          legacyIsMilestoneBinding.setValue(true);
        }
        if (isMileStoneInput) {
          isMileStoneInput.fire();
        }
        applyColor();
      }, 100);
      return () => clearTimeout(timer);
    }, [
      applyColor,
      isMileStoneInput,
      isMilestone,
      isMilestoneBinding,
      legacyIsMilestoneBinding,
    ]);

    useEffect(() => {
      if (!triggerOpen || shaking) return;

      startOpenBinding.trigger();
      legacyStartOpenBinding.trigger();
      startOpenInput?.fire();
    }, [legacyStartOpenBinding, startOpenBinding, startOpenInput, triggerOpen, shaking]);

    return (
      <div
        ref={containerRef}
        className={className}
        style={{
          width: width ?? '100%',
          height: height ?? '100%',
          display: 'block', // Ensures no inline alignment issues
        }}
      >
        {hasSource && (
          <RiveComponent
            style={{ width: '100%', height: '100%', display: 'block' }}
          />
        )}
      </div>
    );
  }
);

// Display name for debugging
GiftRive.displayName = 'GiftRive';

type GiftBoxProps = {
  phase: 'idle' | 'shaking' | 'revealed';
  onOpen: () => void;
  loadingText?: string;
  isMilestone?: boolean;
  color?: number;
  name?: string;
  rarity?: keyof typeof GIFT_ACCENT;
};

const GIFT_ACCENT = {
  common: '#cbd5e1',
  uncommon: '#6ee7b7',
  rare: '#7dd3fc',
  epic: '#c4b5fd',
  legendary: '#fcd34d',
};

export const GiftBox = ({
  phase,
  onOpen,
  loadingText,
  isMilestone,
  color = 1,
  name = 'Mystery Gift',
  rarity = 'common',
}: GiftBoxProps) => {
  const accent = GIFT_ACCENT[rarity];
  return (
    <motion.div
      key="gift"
      className="flex flex-col items-center cursor-pointer"
      onClick={onOpen}
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{
        scale: 1.5,
        opacity: 0,
        filter: 'blur(20px)',
        transition: { duration: 0.5 },
      }}
    >
      <motion.div
        animate={phase}
        variants={shakeVariants}
        className="relative h-[min(450px,56svh)] w-[min(450px,56svh)] md:h-[min(500px,58svh)] md:w-[min(500px,58svh)]"
      >
        <GiftRive triggerOpen={phase === 'shaking'} isMilestone={isMilestone} color={color} ambient="jump" />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0, transition: { delay: 0.3 } }}
        className="mt-4 space-y-2 px-6 text-center short-screen:mt-2 short-screen:space-y-1"
      >
        <p
          className="text-[12px] font-black uppercase tracking-[0.24em]"
          style={{ color: accent }}
        >
          {name}
        </p>
        <h2 className="text-4xl font-black tracking-tight text-white short-screen:text-3xl">
          {phase === 'shaking' ? 'Unwrapping…' : 'Tap to unwrap'}
        </h2>
        {phase === 'shaking' && (
          <p className="mx-auto max-w-[19rem] text-base font-bold text-slate-300 animate-pulse min-h-[3em] short-screen:text-sm">
            {loadingText}
          </p>
        )}
      </motion.div>
    </motion.div>
  );
};
