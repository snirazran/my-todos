'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alignment,
  DrawOptimizationOptions,
  Fit,
  Layout,
  Rive,
  type RiveFile,
  type ViewModelInstance,
} from '@rive-app/react-canvas-lite';
import {
  getTrainJourneyFile,
  loadTrainSeamMask,
  preloadTrainJourneyFile,
  riveDevicePixelRatio,
} from '@/lib/riveLoader';
import { ROOM_HEIGHT, ROOM_WIDTH, type RoomMetrics } from '@/lib/room/geometry';
import { cn } from '@/lib/utils';

const ARTBOARD = 'Journey - Train';
const STATE_MACHINE = 'Journey';
const VIEW_MODEL = 'Journey';
const INSTANCE = 'Train';
const FROG_CENTER_X = 1200.5;
const TRANSITION_MS = 2400;
const FLASH_PEAK_MS = 950;
const IDLE_MS = 8000;
const IDLE_FALLBACK_MS = 700;

const SEAM_GLASS = { halfWidth: 170, top: 480, bottom: 910 };

type Frame = {
  left: number;
  top: number;
  width: number;
  planeLeft: number;
  planeTop: number;
  unit: number;
};

export type JourneyMode = 'depart' | 'ride' | 'arrive';

function useTrainJourneyFile(): RiveFile | null {
  const [file, setFile] = useState<RiveFile | null>(getTrainJourneyFile);
  useEffect(() => {
    if (file) return;
    let alive = true;
    void preloadTrainJourneyFile().then((loaded) => {
      if (alive && loaded) setFile(loaded);
    });
    return () => {
      alive = false;
    };
  }, [file]);
  return file;
}

export function warmTrainJourney() {
  void preloadTrainJourneyFile();
}

type JourneySceneProps = {
  metrics: Pick<RoomMetrics, 'scale' | 'top'>;
  mode: JourneyMode;
  active?: boolean;
  onCarriageChange?: (visible: boolean) => void;
  onArrived?: () => void;
  onShown?: () => void;
  className?: string;
  style?: React.CSSProperties;
};

export function JourneyScene({
  metrics,
  mode,
  active = true,
  onCarriageChange,
  onArrived,
  onShown,
  className,
  style,
}: JourneySceneProps) {
  const file = useTrainJourneyFile();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const planeRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const riveRef = useRef<Rive | null>(null);
  const instanceRef = useRef<ViewModelInstance | null>(null);
  const pauseTimerRef = useRef(0);
  const busyUntilRef = useRef(0);
  const idleTimerRef = useRef(0);
  const transitionUntilRef = useRef(0);
  const idleLoopRef = useRef<() => void>(() => {});
  const firedRef = useRef<JourneyMode | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const onArrivedRef = useRef(onArrived);
  onArrivedRef.current = onArrived;
  const onCarriageRef = useRef(onCarriageChange);
  onCarriageRef.current = onCarriageChange;
  const onShownRef = useRef(onShown);
  onShownRef.current = onShown;

  const sideRefs = useRef<(HTMLCanvasElement | null)[]>([]);
  const seamRefs = useRef<(HTMLCanvasElement | null)[]>([]);
  const frameRef = useRef<Frame | null>(null);
  const maskRef = useRef<HTMLImageElement | null>(null);
  const copyFrameRef = useRef(0);

  const [bound, setBound] = useState(false);
  const [shown, setShown] = useState(false);
  const [carriage, setCarriage] = useState(mode === 'ride');
  const [sideCount, setSideCount] = useState(0);

  useEffect(() => {
    onCarriageRef.current?.(carriage);
  }, [carriage]);

  useEffect(() => {
    if (shown) onShownRef.current?.();
  }, [shown]);

  const copySides = useCallback(() => {
    const source = canvasRef.current;
    if (!source || !source.width || !source.height) return;
    for (const side of sideRefs.current) {
      if (!side) continue;
      if (side.width !== source.width) side.width = source.width;
      if (side.height !== source.height) side.height = source.height;
      const context = side.getContext('2d');
      if (!context) continue;
      context.clearRect(0, 0, side.width, side.height);
      context.drawImage(source, 0, 0);
    }

    const frame = frameRef.current;
    const mask = maskRef.current;
    if (!frame || !mask) return;
    const ratio = source.width / frame.width;
    const unit = frame.unit * ratio;
    const sx = ((FROG_CENTER_X - SEAM_GLASS.halfWidth) * frame.unit + frame.planeLeft - frame.left) * ratio;
    const sy = (SEAM_GLASS.top * frame.unit + frame.planeTop - frame.top) * ratio;
    const sw = SEAM_GLASS.halfWidth * 2 * unit;
    const sh = (SEAM_GLASS.bottom - SEAM_GLASS.top) * unit;
    for (const seam of seamRefs.current) {
      if (!seam) continue;
      const w = Math.round(sw);
      const h = Math.round(sh);
      if (seam.width !== w) seam.width = w;
      if (seam.height !== h) seam.height = h;
      const context = seam.getContext('2d');
      if (!context) continue;
      context.globalCompositeOperation = 'source-over';
      context.clearRect(0, 0, w, h);
      context.drawImage(source, sx, sy, sw, sh, 0, 0, w, h);
      context.globalCompositeOperation = 'destination-in';
      context.drawImage(mask, 0, 0, w, h);
      context.globalCompositeOperation = 'source-over';
    }
  }, []);

  useEffect(() => {
    let alive = true;
    void loadTrainSeamMask().then((image) => {
      if (!alive || !image) return;
      maskRef.current = image;
      copySides();
    });
    return () => {
      alive = false;
    };
  }, [copySides]);

  const keepCopying = useCallback(() => {
    if (copyFrameRef.current || !sideRefs.current.some(Boolean)) return;
    const tick = () => {
      copySides();
      if (performance.now() < busyUntilRef.current + 120) {
        copyFrameRef.current = requestAnimationFrame(tick);
      } else {
        copyFrameRef.current = 0;
      }
    };
    copyFrameRef.current = requestAnimationFrame(tick);
  }, [copySides]);

  const run = useCallback((ms: number) => {
    const rive = riveRef.current;
    if (!rive) return;
    busyUntilRef.current = Math.max(busyUntilRef.current, performance.now() + ms);
    keepCopying();
    rive.play();
    window.clearTimeout(pauseTimerRef.current);
    pauseTimerRef.current = window.setTimeout(() => {
      riveRef.current?.pause();
    }, busyUntilRef.current - performance.now() + 60);
  }, []);

  const fire = useCallback(
    (name: string, ms: number) => {
      const trigger = instanceRef.current?.trigger(name);
      if (!trigger) return false;
      riveRef.current?.play();
      trigger.trigger();
      run(ms);
      return true;
    },
    [run],
  );

  const place = useCallback(() => {
    const container = containerRef.current;
    const plane = planeRef.current;
    const canvas = canvasRef.current;
    if (!container || !plane || !canvas) return null;
    const left = Math.max(0, plane.offsetLeft);
    const top = Math.max(0, plane.offsetTop);
    const right = Math.min(container.clientWidth, plane.offsetLeft + plane.offsetWidth);
    const bottom = Math.min(container.clientHeight, plane.offsetTop + plane.offsetHeight);
    const width = right - left;
    const height = bottom - top;
    if (width <= 0 || height <= 0) return null;

    canvas.style.left = `${left}px`;
    canvas.style.top = `${top}px`;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const tiles = width >= plane.offsetWidth - 1 ? Math.ceil(left / width) : 0;
    setSideCount(tiles);
    sideRefs.current.forEach((side, i) => {
      if (!side) return;
      const step = Math.floor(i / 2) + 1;
      const offset = i % 2 === 0 ? -step * width : step * width;
      side.style.left = `${left + offset}px`;
      side.style.top = `${top}px`;
      side.style.width = `${width}px`;
      side.style.height = `${height}px`;
    });

    const unit = plane.offsetWidth / ROOM_WIDTH;
    frameRef.current = {
      left,
      top,
      width,
      planeLeft: plane.offsetLeft,
      planeTop: plane.offsetTop,
      unit,
    };
    seamRefs.current.forEach((seam, i) => {
      if (!seam) return;
      const step = Math.floor(i / 2);
      const seamX = i % 2 === 0 ? left - step * width : left + (step + 1) * width;
      seam.style.left = `${seamX - SEAM_GLASS.halfWidth * unit}px`;
      seam.style.top = `${plane.offsetTop + SEAM_GLASS.top * unit}px`;
      seam.style.width = `${SEAM_GLASS.halfWidth * 2 * unit}px`;
      seam.style.height = `${(SEAM_GLASS.bottom - SEAM_GLASS.top) * unit}px`;
    });

    const dpr = riveDevicePixelRatio();
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;

    const minX = (plane.offsetLeft - left) * dpr;
    const minY = (plane.offsetTop - top) * dpr;
    return new Layout({
      fit: Fit.Contain,
      alignment: Alignment.TopLeft,
      minX,
      minY,
      maxX: minX + plane.offsetWidth * dpr,
      maxY: minY + plane.offsetHeight * dpr,
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!file || !canvas) return;
    let disposed = false;

    const rive = new Rive({
      riveFile: file,
      canvas,
      artboard: ARTBOARD,
      stateMachines: STATE_MACHINE,
      autoplay: true,
      autoBind: false,
      drawingOptions: DrawOptimizationOptions.AlwaysDraw,
      layout: place() ?? new Layout({ fit: Fit.Contain }),
      onStateChange: (event) => {
        const states = Array.isArray(event.data) ? event.data : [];
        if (states.some((state) => /riding/i.test(String(state)))) idleLoopRef.current();
      },
      onLoad: () => {
        if (disposed) return;
        const viewModel = rive.viewModelByName(VIEW_MODEL) ?? rive.defaultViewModel();
        const instance =
          viewModel?.instanceByName(INSTANCE) ?? viewModel?.defaultInstance() ?? null;
        if (!instance) return;
        rive.bindViewModelInstance(instance);
        riveRef.current = rive;
        instanceRef.current = instance;
        setBound(true);
      },
    });

    return () => {
      disposed = true;
      window.clearTimeout(pauseTimerRef.current);
      window.clearTimeout(idleTimerRef.current);
      riveRef.current = null;
      instanceRef.current = null;
      firedRef.current = null;
      busyUntilRef.current = 0;
      setBound(false);
      setShown(false);
      rive.cleanup();
    };
  }, [file, place]);

  useEffect(() => {
    sideRefs.current.length = sideCount * 2;
    seamRefs.current.length = sideCount * 2;
    if (!sideCount) return;
    place();
    copySides();
    keepCopying();
  }, [sideCount, place, copySides, keepCopying]);

  useEffect(() => () => cancelAnimationFrame(copyFrameRef.current), []);

  useEffect(() => {
    if (!bound) return;
    const container = containerRef.current;
    if (!container) return;
    const relayout = () => {
      const rive = riveRef.current;
      const layout = place();
      if (!rive || !layout) return;
      rive.layout = layout;
      run(200);
    };
    relayout();
    const observer = new ResizeObserver(relayout);
    observer.observe(container);
    return () => observer.disconnect();
  }, [bound, place, run, metrics.scale, metrics.top]);

  useEffect(() => {
    if (!bound || firedRef.current === mode) return;
    firedRef.current = mode;
    const timers: number[] = [];

    if (mode === 'depart') {
      transitionUntilRef.current = performance.now() + TRANSITION_MS;
      fire('departure', TRANSITION_MS);
      timers.push(window.setTimeout(() => setCarriage(true), FLASH_PEAK_MS));
    } else if (mode === 'ride') {
      setCarriage(true);
      run(200);
    } else if (mode === 'arrive') {
      transitionUntilRef.current = performance.now() + TRANSITION_MS;
      if (!fire('arrive', TRANSITION_MS)) {
        onArrivedRef.current?.();
        return;
      }
      timers.push(window.setTimeout(() => setCarriage(false), FLASH_PEAK_MS));
      timers.push(
        window.setTimeout(() => onArrivedRef.current?.(), TRANSITION_MS + 80),
      );
    }

    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setShown(true));
    });
    return () => {
      cancelAnimationFrame(frame);
      timers.forEach((timer) => window.clearTimeout(timer));
      firedRef.current = null;
    };
  }, [bound, mode, fire, run]);

  useEffect(() => {
    if (!bound || mode === 'arrive') return;
    const loop = () => {
      window.clearTimeout(idleTimerRef.current);
      const wait = transitionUntilRef.current - performance.now();
      if (wait > 0) {
        idleTimerRef.current = window.setTimeout(loop, wait + 20);
        return;
      }
      if (!activeRef.current || document.hidden) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (fire('playIdle', IDLE_MS)) {
        idleTimerRef.current = window.setTimeout(loop, IDLE_MS + IDLE_FALLBACK_MS);
      }
    };
    idleLoopRef.current = loop;
    loop();
    const onVisible = () => {
      if (!document.hidden) loop();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      idleLoopRef.current = () => {};
      window.clearTimeout(idleTimerRef.current);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [bound, mode, active, fire]);

  const { scale } = metrics;
  const planeLeft = `calc(50% - ${FROG_CENTER_X * scale}px)`;

  return (
    <div
      ref={containerRef}
      aria-hidden
      className={cn('overflow-hidden', className)}
      style={style}
    >
      <div
        ref={planeRef}
        className="absolute"
        style={{
          top: metrics.top,
          left: planeLeft,
          width: ROOM_WIDTH * scale,
          height: ROOM_HEIGHT * scale,
        }}
      />
      <canvas
        ref={canvasRef}
        className={cn('absolute block', shown ? 'opacity-100' : 'opacity-0')}
      />
      {Array.from({ length: sideCount * 2 }).map((_, i) => (
        <canvas
          key={i}
          ref={(el) => {
            sideRefs.current[i] = el;
          }}
          className={cn('absolute block', shown ? 'opacity-100' : 'opacity-0')}
        />
      ))}
      {Array.from({ length: sideCount * 2 }).map((_, i) => (
        <canvas
          key={`seam-${i}`}
          ref={(el) => {
            seamRefs.current[i] = el;
          }}
          className={cn('absolute block', shown ? 'opacity-100' : 'opacity-0')}
        />
      ))}
    </div>
  );
}
