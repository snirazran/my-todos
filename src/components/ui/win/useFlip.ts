import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

const FOLD_MS = 130;
const OPEN_MS = 300;
const EDGE = 'scaleX(0)';

export function useFlip<T extends { id: string } | undefined>(item: T) {
  const still = !!useReducedMotion();
  const face = useRef<HTMLSpanElement | null>(null);
  const [held, hold] = useState(item);
  const first = useRef(held);

  useEffect(() => {
    if (held?.id === item?.id) return;
    const node = face.current;
    if (still || !node || !held) {
      hold(item);
      return;
    }
    const fold = node.animate({ transform: EDGE }, { duration: FOLD_MS, easing: 'ease-in', fill: 'forwards' });
    let live = true;
    fold.onfinish = () => {
      if (live) hold(item);
    };
    return () => {
      live = false;
      window.setTimeout(() => fold.cancel(), 0);
    };
  }, [item, held, still]);

  useLayoutEffect(() => {
    if (still || held === first.current) return;
    first.current = held;
    face.current?.animate(
      [
        { transform: EDGE, easing: 'cubic-bezier(0.2, 0.8, 0.4, 1)' },
        { transform: 'scaleX(1.05)', offset: 0.62, easing: 'ease-in-out' },
        { transform: 'scaleX(1)' },
      ],
      { duration: OPEN_MS },
    );
  }, [held, still]);

  return [held, face] as const;
}
