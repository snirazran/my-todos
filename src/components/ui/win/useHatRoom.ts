import { useLayoutEffect, useState, type RefObject } from 'react';

const SIZE = 96;
const SOLID = 60;
const WAIST = Math.round(SIZE * 0.6);
const GROW = 1.22;
const LIFT = 34;
const GAP = 12;
const EDGE = 8;
const SETTLE_MS = [40, 160];
const STANDS_AT = 0.785;

export type HatRoom = { lift: number; grow: number };

const USUAL: HatRoom = { lift: LIFT, grow: GROW };

function crownOf(canvas: HTMLCanvasElement): number | null {
  const small = document.createElement('canvas');
  small.width = SIZE;
  small.height = SIZE;
  const context = small.getContext('2d', { willReadFrequently: true });
  if (!context || !canvas.width || !canvas.height) return null;
  try {
    context.drawImage(canvas, 0, 0, SIZE, SIZE);
    const { data } = context.getImageData(0, 0, SIZE, SIZE);
    const solid = (row: number, column: number) => data[(row * SIZE + column) * 4 + 3] > SOLID;
    let below = Array.from({ length: SIZE }, (_, column) => solid(WAIST, column));
    if (!below.includes(true)) return null;
    for (let row = WAIST - 1; row >= 0; row -= 1) {
      const here = below.map((_, column) => solid(row, column) && (below[column - 1] || below[column] || below[column + 1]));
      if (!here.includes(true)) return (row + 1) / SIZE;
      below = here;
    }
    return 0;
  } catch {
    return null;
  }
}

function measure(title: HTMLElement, art: HTMLElement): HatRoom {
  const canvas = art.querySelector('canvas');
  const seat = canvas?.closest<HTMLElement>('[data-seat]');
  const crown = canvas && crownOf(canvas);
  if (!canvas || !seat || crown === null) return USUAL;
  const body = seat.getBoundingClientRect();
  const drawn = canvas.getBoundingClientRect();
  const floor = art.getBoundingClientRect();
  const head = title.getBoundingClientRect();
  if (!body.height || !art.offsetHeight) return USUAL;
  const top = (drawn.top - body.top + crown * drawn.height) / body.height;
  const reach = (STANDS_AT - top) * seat.offsetHeight * (floor.height / art.offsetHeight);
  const safe = parseFloat(getComputedStyle(title).getPropertyValue('--safe-top')) || 0;
  const room = Math.max(0, head.top - safe - EDGE);
  const wanted = head.bottom + GAP - (floor.bottom - reach * GROW);
  const lift = Math.min(room, Math.max(LIFT, wanted));
  const fits = (floor.bottom - head.bottom - GAP + lift) / reach;
  return { lift, grow: Math.min(GROW, Math.max(1, fits)) };
}

export function useHatRoom({ worn, dressed, title, art }: {
  worn: boolean;
  dressed: boolean;
  title: RefObject<HTMLElement | null>;
  art: RefObject<HTMLElement | null>;
}): HatRoom {
  const [room, setRoom] = useState(USUAL);
  useLayoutEffect(() => {
    if (!worn) return;
    const look = () => {
      if (!title.current || !art.current) return;
      const next = measure(title.current, art.current);
      setRoom((now) => (Math.abs(now.lift - next.lift) < 1 && Math.abs(now.grow - next.grow) < 0.01 ? now : next));
    };
    look();
    const timers = SETTLE_MS.map((delay) => window.setTimeout(look, delay));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [worn, dressed, title, art]);
  return worn ? room : USUAL;
}
