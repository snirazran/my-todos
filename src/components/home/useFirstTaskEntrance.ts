import { useLayoutEffect, useRef } from 'react';

// Leave the task itself to taskEntrance. Only reveal the controls when a
// previously empty Today gains a task, after the mobile composer lets go.
export function useFirstTaskEntrance(inactive: boolean, empty: boolean, composing: boolean) {
  const sheet = useRef<HTMLDivElement>(null);
  const wasEmpty = useRef(false);

  useLayoutEffect(() => {
    if (inactive || empty) {
      wasEmpty.current = !inactive && empty;
      return;
    }
    if (!wasEmpty.current || composing || !sheet.current) return;
    wasEmpty.current = false;

    const root = sheet.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const reveal = (selector: string, from: Keyframe, delay: number, duration: number) => {
      // The mobile and desktop headers share markup but only one is visible.
      root.querySelectorAll<HTMLElement>(selector).forEach((el) => {
        if (!el.offsetWidth || !el.animate) return;
        el.animate(
          [{ opacity: 0, ...(reduce ? {} : from) }, {
            opacity: 1,
            ...(!reduce && from.clipPath ? { clipPath: 'inset(0)' } : {}),
          }],
          { delay: reduce ? 0 : delay, duration: reduce ? 150 : duration,
            easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'backwards' },
        );
      });
    };
    reveal('[data-today-title]', { transform: 'translateY(8px)' }, 0, 200);
    reveal('[data-today-meter]', { clipPath: 'inset(0 calc(100% - 32px) 0 0)' }, 40, 240);
    reveal('[data-today-count]', { transform: 'scale(0.94)' }, 100, 160);
  }, [inactive, empty, composing]);

  return sheet;
}
