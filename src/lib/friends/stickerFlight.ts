import { create } from 'zustand';

const FLIGHT_MS = 640;
const IMPACT = 0.74;
const LAYER = '10030';

type StickerFlight = { id?: string; from?: DOMRect };

export const useStickerFlight = create<StickerFlight>(() => ({}));

export function holdSticker(id?: string) {
  useStickerFlight.setState({ id, from: undefined });
}

export function launchSticker(id: string, from: DOMRect) {
  useStickerFlight.setState({ id, from });
}

export function flySticker(node: HTMLElement, from: DOMRect, { tilt, onImpact, onDone }: {
  tilt: number; onImpact: () => void; onDone?: () => void;
}) {
  const box = node.getBoundingClientRect();
  const size = node.offsetWidth;
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const dx = from.left + from.width / 2 - x;
  const dy = from.top + from.height / 2 - y;
  const scale = from.width / size;
  const peak = Math.min(dy, 0) - 54;

  const ghost = document.createElement('div');
  ghost.innerHTML = node.innerHTML;
  ghost.querySelector('svg')?.style.setProperty('width', '100%');
  ghost.querySelector('svg')?.style.setProperty('height', '100%');
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, {
    position: 'fixed', left: `${x - size / 2}px`, top: `${y - size / 2}px`,
    width: `${size}px`, height: `${size}px`, zIndex: LAYER, pointerEvents: 'none',
  });
  document.body.append(ghost);
  node.style.opacity = '0';

  const pose = (px: number, py: number, turn: number, sx: number, sy = sx) =>
    `translate(${px}px, ${py}px) rotate(${turn}deg) scale(${sx}, ${sy})`;
  const flight = ghost.animate([
    { transform: pose(dx, dy, 0, scale), easing: 'cubic-bezier(.2,.7,.4,1)' },
    { transform: pose(dx * 0.62, peak, 16, scale * 1.12), offset: 0.34, easing: 'cubic-bezier(.55,0,.9,.55)' },
    { transform: pose(0, 0, tilt, 1.28, 0.78), offset: IMPACT, easing: 'cubic-bezier(.2,.8,.4,1)' },
    { transform: pose(0, -5, tilt, 0.9, 1.14), offset: 0.87, easing: 'ease-in-out' },
    { transform: pose(0, 0, tilt, 1) },
  ], { duration: FLIGHT_MS, fill: 'forwards' });

  const impact = window.setTimeout(onImpact, FLIGHT_MS * IMPACT);
  const clear = () => {
    ghost.remove();
    node.style.opacity = '';
  };
  flight.onfinish = () => {
    clear();
    onDone?.();
  };
  return () => {
    window.clearTimeout(impact);
    flight.onfinish = null;
    flight.cancel();
    clear();
  };
}
