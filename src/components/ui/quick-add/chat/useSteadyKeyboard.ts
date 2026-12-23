import { useLayoutEffect, type RefObject } from 'react';

const appleTouch = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function useSteadyKeyboard(active: boolean, input: RefObject<HTMLTextAreaElement | null>) {
  useLayoutEffect(() => {
    const field = input.current;
    const view = window.visualViewport;
    if (!active || !field || !view || !appleTouch()) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const hide = () => {
      cancelAnimationFrame(frame);
      field.style.transform = 'translateY(-2000px)';
      frame = requestAnimationFrame(() => { field.style.transform = ''; });
    };
    const press = (event: TouchEvent) => {
      x = event.touches[0].clientX;
      y = event.touches[0].clientY;
    };
    const tap = (event: TouchEvent) => {
      const { clientX, clientY } = event.changedTouches[0];
      if (document.activeElement === field || !event.cancelable || Math.hypot(clientX - x, clientY - y) > 10) return;
      event.preventDefault();
      hide();
      field.focus({ preventScroll: true });
    };
    const settle = () => {
      if (document.activeElement !== field || view.scale > 1.01) return;
      if (view.offsetTop > 1 || window.scrollY > 1) window.scrollTo(0, 0);
    };
    field.addEventListener('touchstart', press, { passive: true });
    field.addEventListener('touchend', tap);
    field.addEventListener('focus', hide);
    view.addEventListener('resize', settle);
    view.addEventListener('scroll', settle);
    window.addEventListener('scroll', settle);
    return () => {
      cancelAnimationFrame(frame);
      field.style.transform = '';
      field.removeEventListener('touchstart', press);
      field.removeEventListener('touchend', tap);
      field.removeEventListener('focus', hide);
      view.removeEventListener('resize', settle);
      view.removeEventListener('scroll', settle);
      window.removeEventListener('scroll', settle);
    };
  }, [active, input]);
}
