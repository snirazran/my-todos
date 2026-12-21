'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CloudUpload, X } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthContext';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { openGuestSave, useGuestSaved } from '@/components/ui/GuestSaveSheet';

const SNOOZE_KEY = 'guestBannerSnoozedAt';
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

type FrogIndices = React.ComponentProps<typeof FrogSnapshot>['indices'];

export function GuestBackupCard({
  indices,
  onSave,
  onDismiss,
}: {
  indices?: FrogIndices;
  onSave: () => void;
  onDismiss: () => void;
}) {
  return (
    <div className="relative flex items-center gap-2.5 rounded-[20px] border border-primary/15 bg-card py-2.5 pl-2 pr-2 shadow-[0_2px_0_hsl(var(--primary)/0.1)] narrow:gap-1.5">
      <span
        aria-hidden
        className="relative size-14 shrink-0 overflow-hidden rounded-2xl bg-gradient-to-b from-sky-100 to-emerald-50 dark:from-sky-950/60 dark:to-emerald-950/30 narrow:size-11"
      >
        <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 narrow:scale-90">
          <FrogSnapshot
            indices={indices}
            width={64}
            height={72}
            visualOffsetY={0}
          />
        </span>
      </span>

      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-black leading-tight tracking-tight text-foreground narrow:text-[13px]">
          Keep your frog safe
        </span>
        <span className="mt-0.5 block text-[12.5px] font-semibold leading-snug text-muted-foreground">
          Saved on this device only
        </span>
      </span>

      <button
        type="button"
        onClick={onSave}
        aria-label="Back up your frog"
        className="mb-0.5 inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-[14px] bg-primary px-3.5 text-sm font-black tracking-tight text-primary-foreground shadow-[inset_0_2px_0_#ffffff26,0_3px_0_#2c511a] transition-[transform,box-shadow] hover:bg-primary/95 focus-visible:outline-primary active:translate-y-0.5 active:shadow-none narrow:gap-1 narrow:px-2 narrow:text-[13px]"
      >
        <CloudUpload aria-hidden size={18} strokeWidth={2.5} />
        Back up
      </button>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss backup reminder"
        className="-ml-1 grid h-11 w-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <X className="size-4" strokeWidth={2.75} />
      </button>
    </div>
  );
}

export function GuestAccountBanner() {
  const { user, loading } = useAuth();
  const saved = useGuestSaved();
  const [snoozed, setSnoozed] = useState(true);
  const show = !loading && !!user?.isAnonymous && !saved && !snoozed;
  const { indices } = useWardrobeIndices(show);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SNOOZE_KEY);
      const at = raw ? Number(raw) : 0;
      setSnoozed(Number.isFinite(at) && Date.now() - at < SNOOZE_MS);
    } catch {
      setSnoozed(false);
    }
  }, []);

  const dismiss = () => {
    setSnoozed(true);
    try {
      window.localStorage.setItem(SNOOZE_KEY, String(Date.now()));
    } catch {}
  };

  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="px-1.5 pt-1.5 md:px-4"
        >
          <GuestBackupCard
            indices={indices}
            onSave={() => openGuestSave('banner')}
            onDismiss={dismiss}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
