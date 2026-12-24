import { useRiveInteractionPause } from '@/lib/riveInteractionPause';

const STIFFNESS = 540;
const DAMPING = 46;
const FRAME = 1 / 60;
const MAX_FRAMES = 48;

function springFrames(from: number, velocity: number) {
  const w0 = Math.sqrt(STIFFNESS);
  const zeta = DAMPING / (2 * w0);
  const wd = w0 * Math.sqrt(1 - zeta * zeta);
  const b = (velocity + zeta * w0 * from) / wd;
  const frames = [from];
  for (let i = 1; i < MAX_FRAMES; i++) {
    const t = i * FRAME;
    const x = Math.exp(-zeta * w0 * t) * (from * Math.cos(wd * t) + b * Math.sin(wd * t));
    if (Math.abs(x) < 0.5 && Math.abs(frames[i - 1]) < 0.5) break;
    frames.push(x);
  }
  frames.push(0);
  return frames;
}

const shift = (x: number) => `translate3d(${x}px, 0, 0)`;

export function createPageGlide(onRest: () => void) {
  let el: HTMLElement | null = null;
  let glide: Animation | null = null;
  let x = 0;
  let moving = false;

  const setMoving = (next: boolean) => {
    if (moving === next) return;
    moving = next;
    const { acquire, release } = useRiveInteractionPause.getState();
    if (next) acquire();
    else release();
    if (!el) return;
    el.parentElement?.toggleAttribute('data-moving', next);
    el.style.willChange = next ? 'transform' : '';
  };

  const set = (next: number) => {
    x = next;
    if (el) el.style.transform = next ? shift(next) : '';
  };

  const stop = () => {
    if (glide && el) {
      const current = new DOMMatrixReadOnly(getComputedStyle(el).transform).m41;
      glide.onfinish = null;
      glide.cancel();
      glide = null;
      set(current);
    }
    return x;
  };

  const rest = () => {
    glide = null;
    set(0);
    setMoving(false);
    onRest();
  };

  return {
    attach(node: HTMLElement | null) {
      if (!node) {
        stop();
        setMoving(false);
      }
      el = node;
    },
    get x() { return x; },
    get moving() { return moving; },
    stop,
    begin() {
      setMoving(true);
      return stop();
    },
    set,
    settle(velocity: number, reduced: boolean) {
      if (!el) return;
      stop();
      if (reduced || (Math.abs(x) < 0.5 && Math.abs(velocity) < 8)) {
        rest();
        return;
      }
      setMoving(true);
      const frames = springFrames(x, velocity);
      el.style.transform = '';
      glide = el.animate(frames.map((v) => ({ transform: shift(v) })), {
        duration: (frames.length - 1) * FRAME * 1000,
        easing: 'linear',
      });
      glide.onfinish = rest;
    },
  };
}
