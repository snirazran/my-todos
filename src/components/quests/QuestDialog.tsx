'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useRef, type CSSProperties, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { STAGE_WINDOW } from '@/components/ui/stageWindow';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { cn } from '@/lib/utils';

export function QuestDialog({ open, onClose, title, children }: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useRegisterOpenSheet(open);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <QuestDialogContent title={title}>{children}</QuestDialogContent>
    </Dialog.Root>
  );
}

export function QuestDialogContent({ title, children, busy = false, onBack, requireChoice = false, backdrop }: {
  title: string;
  children: ReactNode;
  busy?: boolean;
  onBack?: () => void;
  requireChoice?: boolean;
  backdrop?: ReactNode;
}) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[1320] bg-black/60" />
      <Dialog.Content
        aria-describedby={undefined}
        style={backdrop ? { '--stage-top': 'env(safe-area-inset-top)' } as CSSProperties : undefined}
        onEscapeKeyDown={event => {
          if (busy || onBack) event.preventDefault();
          if (!busy) onBack?.();
        }}
        onPointerDownOutside={event => { if (busy || requireChoice) event.preventDefault(); }}
        onOpenAutoFocus={() => {
          opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          opener.current?.focus({ preventScroll: true });
        }}
        className={cn('fixed z-[1321] flex flex-col overflow-hidden text-card-foreground', backdrop && [STAGE_WINDOW, 'framed:h-[var(--stage-h)] framed:[--stage-h:min(46rem,calc(100dvh-2rem))]'], backdrop
          ? 'dark inset-0 bg-[#0b2c2b] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] duration-300 animate-in fade-in-0'
          : 'left-1/2 top-1/2 max-h-[86dvh] w-[calc(100%-1.5rem)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-[26px] bg-card shadow-2xl')}
      >
        {backdrop}
        <Dialog.Title className="sr-only">{title}</Dialog.Title>
        {!requireChoice && <Dialog.Close
          aria-label={`Close ${title}`}
          disabled={busy}
          className="absolute right-2 top-[calc(0.5rem+var(--stage-top,0px))] z-20 grid size-11 place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
        >
          <span className={cn('grid size-8 place-items-center rounded-full', backdrop ? 'bg-white/15 text-white' : 'bg-card text-foreground shadow-sm ring-1 ring-black/10')}>
            <X size={18} strokeWidth={2.75} />
          </span>
        </Dialog.Close>}
        <div className={cn('min-h-0 overflow-y-auto overscroll-none', backdrop && 'relative flex flex-1 flex-col overflow-x-hidden')}>{children}</div>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
