'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useRegisterOpenSheet } from '@/lib/sheetStore';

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

export function QuestDialogContent({ title, children, busy = false, onBack, requireChoice = false }: {
  title: string;
  children: ReactNode;
  busy?: boolean;
  onBack?: () => void;
  requireChoice?: boolean;
}) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[1320] bg-black/60" />
      <Dialog.Content
        aria-describedby={undefined}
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
        className="fixed left-1/2 top-1/2 z-[1321] flex max-h-[86dvh] w-[calc(100%-1.5rem)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[26px] bg-card text-card-foreground shadow-2xl"
      >
        <Dialog.Title className="sr-only">{title}</Dialog.Title>
        {!requireChoice && <Dialog.Close
          aria-label={`Close ${title}`}
          disabled={busy}
          className="absolute right-2 top-2 z-20 grid size-11 place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
        >
          <span className="grid size-8 place-items-center rounded-full bg-card text-foreground shadow-sm ring-1 ring-black/10">
            <X size={18} strokeWidth={2.75} />
          </span>
        </Dialog.Close>}
        <div className="min-h-0 overflow-y-auto overscroll-contain">{children}</div>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
