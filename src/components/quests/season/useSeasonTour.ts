import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { hapticTick } from '@/lib/haptics';

const HOLD_MS = 550;
const GLIDE_MS = 1100;
const GLIDE_MS_PER_ROW = 75;
const HURRY_RATE = 5;
const GLIDE_CURVE = [0.6, 0, 0.12, 1] as const;
const GLIDE_EASE = `cubic-bezier(${GLIDE_CURVE.join(', ')})`;

function timeAtProgress(progress: number) {
  const [x1, y1, x2, y2] = GLIDE_CURVE;
  const at = (t: number, a: number, b: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 20; i += 1) {
    const mid = (low + high) / 2;
    if (at(mid, y1, y2) < progress) low = mid;
    else high = mid;
  }
  return at(low, x1, x2);
}

function rowTop(area: HTMLElement, row: HTMLElement) {
  const margin = parseFloat(getComputedStyle(row).scrollMarginTop) || 0;
  const top = area.scrollTop + row.getBoundingClientRect().top - area.getBoundingClientRect().top - margin;
  return Math.max(0, Math.min(top, area.scrollHeight - area.clientHeight));
}

export function scrollToRow(area: HTMLElement | null, row: HTMLElement | null | undefined, behavior: ScrollBehavior) {
  if (area && row) area.scrollTo({ top: rowTop(area, row), behavior });
}

export function useSeasonTour({ open, still, areaRef, trackRef, homeTier, farTier }: {
  open: boolean;
  still: boolean;
  areaRef: RefObject<HTMLElement | null>;
  trackRef: RefObject<HTMLElement | null>;
  homeTier: number;
  farTier: number;
}) {
  const [landed, setLanded] = useState(false);
  const route = useRef({ homeTier, farTier });
  route.current = { homeTier, farTier };

  useLayoutEffect(() => {
    if (!open) {
      setLanded(false);
      return;
    }
    const area = areaRef.current;
    const track = trackRef.current;
    const rowOf = (tier: number) => track?.querySelector<HTMLElement>(`[data-tier="${tier}"]`);
    const home = rowOf(route.current.homeTier);
    if (!area || !track || !home) return;

    const far = rowOf(route.current.farTier);
    area.scrollTop = rowTop(area, home);
    const farTop = far
      ? Math.min(
          rowTop(area, far) - (area.clientHeight - far.offsetHeight) / 2 + 44,
          area.scrollHeight - area.clientHeight,
        )
      : 0;
    const distance = Math.round(farTop - area.scrollTop);
    if (still || !far || distance < far.offsetHeight) {
      setLanded(true);
      return;
    }

    const rows = route.current.farTier - route.current.homeTier;
    const total = GLIDE_MS + rows * GLIDE_MS_PER_ROW;
    const lifted = `translate3d(0, ${-distance}px, 0)`;
    const glide = track.animate(
      [
        { transform: lifted, offset: 0 },
        { transform: lifted, offset: HOLD_MS / (HOLD_MS + total), easing: GLIDE_EASE },
        { transform: 'translate3d(0, 0, 0)', offset: 1 },
      ],
      { duration: HOLD_MS + total },
    );
    const hops: Animation[] = [];
    const hop = (row: HTMLElement, delay: number, duration: number) =>
      row.querySelectorAll('[data-season-star]').forEach((prize) => {
        hops.push(prize.animate(
          [{ scale: 1 }, { scale: 1.14, offset: 0.4 }, { scale: 1 }],
          { duration, delay, easing: 'ease-in-out' },
        ));
      });
    hop(far, 90, HOLD_MS);
    const middle = area.getBoundingClientRect().top + area.clientHeight / 2 + distance;
    track.querySelectorAll<HTMLElement>('[data-tier]').forEach((row) => {
      const box = row.getBoundingClientRect();
      const progress = (middle - (box.top + box.height / 2 + distance)) / distance;
      if (row !== far && progress > 0.04 && progress < 0.92) hop(row, HOLD_MS + timeAtProgress(progress) * total - 140, 380);
    });
    let moved = false;
    let frame = 0;
    const settle = (frames: number) => {
      if (moved) return;
      area.scrollTop = rowTop(area, home);
      if (frames > 0) frame = requestAnimationFrame(() => settle(frames - 1));
    };
    const land = () => {
      settle(3);
      home.querySelector('[data-tier-chip]')?.animate(
        [{ scale: 1 }, { scale: 1.22, offset: 0.35 }, { scale: 0.96, offset: 0.7 }, { scale: 1 }],
        { duration: 460, easing: 'ease-out' },
      );
      hapticTick();
      setLanded(true);
    };
    const hurry = () => {
      if (glide.playState !== 'running') return;
      hops.forEach((animation) => animation.cancel());
      glide.currentTime = Math.max(HOLD_MS, Number(glide.currentTime) || 0);
      glide.updatePlaybackRate(HURRY_RATE);
    };
    const markMoved = () => {
      moved = true;
    };
    glide.onfinish = land;
    const moves = ['touchmove', 'wheel', 'keydown'] as const;
    moves.forEach((name) => area.addEventListener(name, markMoved, { passive: true }));
    const events = ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const;
    events.forEach((name) => area.addEventListener(name, hurry, { passive: true, once: true }));
    return () => {
      glide.onfinish = null;
      cancelAnimationFrame(frame);
      glide.cancel();
      hops.forEach((animation) => animation.cancel());
      moves.forEach((name) => area.removeEventListener(name, markMoved));
      events.forEach((name) => area.removeEventListener(name, hurry));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, still]);

  return landed;
}
