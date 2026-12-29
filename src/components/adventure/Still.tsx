'use client';

import { useLayoutEffect, useRef } from 'react';

export function Still({ canvas }: { canvas: HTMLCanvasElement }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  useLayoutEffect(() => {
    ref.current?.replaceChildren(canvas);
  }, [canvas]);
  return <span ref={ref} aria-hidden className="absolute inset-0 block" />;
}
