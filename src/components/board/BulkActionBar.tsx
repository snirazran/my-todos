'use client';

import { motion, useIsPresent, useReducedMotion } from 'framer-motion';
import {
  Bell, CalendarDays, Ellipsis, LoaderCircle, Repeat, Tag, X,
} from 'lucide-react';
import { Squircle } from '@/components/ui/quick-add/kit';

const actions = [
  { id: 'move', label: 'Move', icon: CalendarDays, tint: 'sky' },
  { id: 'tags', label: 'Tags', icon: Tag, tint: 'teal' },
  { id: 'reminder', label: 'Remind', icon: Bell, tint: 'amber' },
  { id: 'repeat', label: 'Repeat', icon: Repeat, tint: 'violet' },
  { id: 'more', label: 'More', icon: Ellipsis, tint: 'neutral' },
] as const;

export type BulkAction = (typeof actions)[number]['id'] | 'duplicate' | 'section' | 'delete';

export default function BulkActionBar({
  count, total, busy, obscured, onAction, onSelectAll, onExit,
}: {
  count: number;
  total: number;
  busy: boolean;
  obscured: boolean;
  onAction: (action: BulkAction) => void;
  onSelectAll: () => void;
  onExit: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const isPresent = useIsPresent();
  const all = count > 0 && count === total;

  return (
    <motion.div
      data-bulk-bar={isPresent ? 'open' : 'closing'}
      inert={obscured || !isPresent}
      data-has-selection={count > 0 ? '' : undefined}
      role="region"
      aria-label="Bulk edit"
      initial={reduceMotion ? false : { y: '125%' }}
      animate={{ y: '0%' }}
      exit={{ y: '125%' }}
      transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 0.75, 0.25, 1] }}
      className="fixed inset-x-0 bottom-0 z-[70] mx-auto select-none rounded-t-[24px] bg-card px-2 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-2 text-card-foreground shadow-[0_-4px_24px_rgba(20,45,24,0.13)] dark:ring-1 dark:ring-border md:bottom-6 md:max-w-[500px] md:rounded-[24px] md:pb-2 md:shadow-xl"
    >
      <div className="mx-auto max-w-[500px]">
        <div className="flex min-h-[56px] items-center gap-1 px-1">
          <button
            type="button"
            onClick={onExit}
            disabled={busy}
            aria-label="Exit bulk edit"
            className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground active:scale-95 disabled:opacity-40 [@media(hover:hover)]:hover:bg-muted"
          >
            <X size={21} strokeWidth={2.5} />
          </button>
          <span role="status" className="flex flex-1 items-center gap-2 text-[16px] font-bold tracking-tight tabular-nums">
            {busy ? (
              <><LoaderCircle className="size-5 text-primary motion-safe:animate-spin" />Saving…</>
            ) : count ? (
              <><span className="grid min-w-7 place-items-center rounded-[10px] bg-primary px-1.5 py-0.5 text-primary-foreground">{count}</span>selected</>
            ) : 'Select tasks'}
          </span>
          <button
            type="button"
            disabled={busy || !total}
            onClick={onSelectAll}
            className="flex min-h-11 shrink-0 items-center rounded-2xl px-1 text-[13px] font-bold text-primary active:scale-95 disabled:opacity-40"
          >
            <span className="rounded-xl bg-primary/10 px-3 py-2">
              {all ? 'Clear all' : `Select all (${total})`}
            </span>
          </button>
        </div>
        {count > 0 && (
          <div className="grid grid-cols-5 border-t border-border/60 pt-1.5">
            {actions.map(({ id, label, icon: Icon, tint }) => (
              <button
                key={id}
                type="button"
                disabled={busy}
                onClick={() => onAction(id)}
                className="flex min-h-16 touch-manipulation flex-col items-center justify-center gap-1 rounded-2xl text-[12px] font-bold transition-colors active:bg-muted disabled:opacity-45 motion-safe:active:scale-95 [@media(hover:hover)]:hover:bg-muted"
              >
                <Squircle tint={tint} size="lg"><Icon size={20} strokeWidth={2.4} /></Squircle>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
