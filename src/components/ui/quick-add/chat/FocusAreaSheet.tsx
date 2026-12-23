'use client';

import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Check, X } from 'lucide-react';
import { PRIMARY_BUTTON } from '@/components/ui/quick-add/kit';
import { hapticSelect } from '@/lib/haptics';
import type { FocusArea } from '@/lib/quests/types';
import { cn } from '@/lib/utils';
import { reduceMotion } from './useChatSheet';
import s from './chat.module.css';

export function FocusAreaSheet({ areas, selected, style, onSave, onClose }: {
  areas: FocusArea[];
  selected: string[];
  style?: CSSProperties;
  onSave: (ids: string[]) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const leaving = useRef(false);
  const pressed = useRef(false);
  const [picked, setPicked] = useState(selected);

  useLayoutEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    modal.showModal();
    modal.querySelector<HTMLElement>('[data-panel]')?.focus({ preventScroll: true });
    return () => modal.close();
  }, []);

  const close = () => {
    const modal = dialog.current;
    const panel = modal?.firstElementChild;
    if (leaving.current) return;
    if (!modal || !panel || reduceMotion()) return onClose();
    leaving.current = true;
    const timing = { duration: 150, fill: 'forwards' } as const;
    panel.animate([{ transform: 'none' }, { transform: 'translateY(20px)' }], { ...timing, easing: 'cubic-bezier(.32,.72,0,1)' });
    modal.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, easing: 'ease-out' }).onfinish = onClose;
  };

  const toggle = (id: string) => {
    hapticSelect();
    setPicked((ids) => ids.includes(id) ? ids.filter((entry) => entry !== id) : [...ids, id]);
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="focus-areas-title"
      className={s.overlay}
      style={style}
      onCancel={(e) => { e.preventDefault(); e.stopPropagation(); onClose(); }}
      onPointerDown={(e) => { pressed.current = e.target === e.currentTarget; }}
      onClick={(e) => {
        if (pressed.current && e.target === e.currentTarget) close();
        pressed.current = false;
      }}
    >
      <div data-panel tabIndex={-1} className={s.editor} style={{ maxHeight: 'calc(100% - env(safe-area-inset-top) - 24px)' }}>
        <div className="flex shrink-0 items-start gap-3 px-5 pb-2 pt-5 narrow:px-4">
          <div className="min-w-0 flex-1">
            <h2 id="focus-areas-title" className="text-balance text-[22px] font-black leading-tight tracking-tight narrow:text-[20px]">
              What matters to you?
            </h2>
            <p className="mt-1.5 text-balance text-[14px] font-medium leading-snug text-muted-foreground">
              Pick a few. Your ideas and daily questions will match.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={close}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground transition-transform active:scale-95"
          >
            <X className="size-5" strokeWidth={2.75} />
          </button>
        </div>
        <div className="grid min-h-0 grid-cols-2 gap-2.5 overflow-y-auto overscroll-contain px-5 pb-1 pt-2 narrow:gap-2 narrow:px-4">
          {areas.map((area) => {
            const active = picked.includes(area.id);
            return (
              <button
                key={area.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggle(area.id)}
                className={cn(
                  'relative flex min-h-[60px] min-w-0 items-center gap-2 rounded-[18px] border-2 px-2.5 py-2 text-left text-[14px] font-bold leading-tight tracking-tight transition-[background-color,border-color,transform] active:scale-[0.97] narrow:gap-1.5 narrow:px-2 narrow:text-[13px] roomy:gap-3 roomy:px-3.5 roomy:text-[15px] focus-visible:outline-primary',
                  active ? 'border-primary bg-primary/10 text-primary' : 'border-border/70 bg-card [@media(hover:hover)]:hover:border-primary/50',
                )}
              >
                <span aria-hidden className="text-[24px] leading-none narrow:text-[20px]">{area.emoji}</span>
                <span className="min-w-0 flex-1 break-words">{area.short}</span>
                {active && (
                  <span aria-hidden className="absolute -right-1.5 -top-1.5 grid size-[22px] place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-background">
                    <Check className="size-3.5" strokeWidth={4} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="shrink-0 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            className={PRIMARY_BUTTON}
            onClick={() => {
              if (picked.length !== selected.length || picked.some((id) => !selected.includes(id))) onSave(picked);
              close();
            }}
          >
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}
