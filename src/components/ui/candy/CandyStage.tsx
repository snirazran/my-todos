'use client';

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { winVars } from '@/components/ui/win/winLooks';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import styles from './Candy.module.css';

export function CandyStage({ label, leaving, onEscape, children, ...state }: {
  label: string;
  leaving?: boolean;
  onEscape: () => void;
  children: ReactNode;
  'data-phase'?: string;
  'data-opening'?: boolean;
}) {
  const opening = state['data-opening'];
  const box = useRef<HTMLDivElement | null>(null);
  const escape = useRef(onEscape);
  escape.current = onEscape;
  useRegisterOpenSheet(!leaving);

  useLayoutEffect(() => {
    const before = document.activeElement;
    box.current?.focus({ preventScroll: true });
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (opening) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        escape.current();
      }
      if (event.key !== 'Tab') return;
      const buttons = Array.from(box.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? []);
      if (!buttons.length) return;
      event.preventDefault();
      const at = buttons.indexOf(document.activeElement as HTMLElement);
      buttons[(at + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [opening]);

  return createPortal(
    <div
      ref={box}
      {...state}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      data-leaving={leaving || undefined}
      className={styles.stage}
      style={winVars('legendary')}
    >
      <span aria-hidden className={styles.rays} />
      {children}
    </div>,
    document.body,
  );
}
