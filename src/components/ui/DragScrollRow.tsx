'use client';

import React from 'react';
import { cn } from '@/lib/utils';

const LINE_PX = 32;

export function DragScrollRow({
  className,
  children,
  wheel = false,
  rowRef,
  ...props
}: React.HTMLAttributes<HTMLElement> & {
  wheel?: boolean;
  rowRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const ownRef = React.useRef<HTMLDivElement | null>(null);
  const ref = rowRef ?? ownRef;
  const dragRef = React.useRef({ active: false, moved: false, startX: 0, startScroll: 0 });

  React.useEffect(() => {
    const el = ref.current;
    if (!el || !wheel) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      const max = el.scrollWidth - el.clientWidth;
      const next = Math.min(max, Math.max(0, el.scrollLeft + e.deltaY * (e.deltaMode === 1 ? LINE_PX : 1)));
      if (max <= 1 || Math.abs(next - el.scrollLeft) < 1) return;
      e.preventDefault();
      el.scrollLeft = next;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [ref, wheel]);

  const onMouseDown = React.useCallback((e: React.MouseEvent) => {
    const el = ref.current;
    if (!el || e.button !== 0) return;
    if (el.scrollWidth <= el.clientWidth) return;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startScroll: el.scrollLeft,
    };
    const onMove = (ev: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag.active) return;
      const dx = ev.clientX - drag.startX;
      if (!drag.moved && Math.abs(dx) > 4) drag.moved = true;
      if (drag.moved) {
        el.scrollLeft = drag.startScroll - dx;
        ev.preventDefault();
      }
    };
    const onUp = () => {
      dragRef.current.active = false;
      window.setTimeout(() => { dragRef.current.moved = false; }, 0);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, [ref]);

  const onClickCapture = React.useCallback((e: React.MouseEvent) => {
    if (dragRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      dragRef.current.moved = false;
    }
  }, []);

  const onDragStart = React.useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  return (
    <div
      {...props}
      ref={ref}
      onMouseDown={onMouseDown}
      onClickCapture={onClickCapture}
      onDragStart={onDragStart}
      className={cn(
        'flex gap-2.5 overflow-x-auto pb-1 [-webkit-overflow-scrolling:touch] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        'md:cursor-grab md:select-none md:active:cursor-grabbing',
        className,
      )}
    >
      {children}
    </div>
  );
}
