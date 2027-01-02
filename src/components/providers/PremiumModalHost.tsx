'use client';

import { PlusUpgradeModal } from '@/components/ui/deferredSheets';
import { useUIStore } from '@/lib/uiStore';
import { deferred } from '@/lib/deferred';

const PlusWelcomeHost = deferred(() => import('@/components/ui/PlusWelcome').then((m) => m.PlusWelcomeHost), { host: true, priority: 3 });
const PlusEndingHost = deferred(() => import('@/components/ui/PlusEndingSheet').then((m) => m.PlusEndingHost), { host: true, priority: 3 });
const PlusPreviewHost = deferred(() => import('@/components/ui/PlusPreview').then((m) => m.PlusPreviewHost), { host: true, priority: 3 });
const GuestSaveHost = deferred(() => import('@/components/ui/GuestSaveSheet').then((m) => m.GuestSaveHost), { host: true, priority: 3 });

/**
 * The one mount for the store-driven Plus paywall.
 *
 * `setPremiumModalOpen` is called from all over the app — insights, campaigns,
 * the fly limit, the task-completion intro — but the modal itself used to be
 * rendered only inside HomeDashboard, so every one of those calls silently did
 * nothing unless the user happened to be on the home page.
 */
export function PremiumModalHost() {
  const open = useUIStore((s) => s.isPremiumModalOpen);
  const placement = useUIStore((s) => s.premiumModalPlacement);
  const focus = useUIStore((s) => s.premiumModalFocus);
  const setOpen = useUIStore((s) => s.setPremiumModalOpen);

  return (
    <>
      <PlusUpgradeModal
        open={open}
        placement={placement}
        focus={focus}
        onClose={() => setOpen(false)}
      />
      <PlusWelcomeHost />
      <PlusEndingHost />
      <PlusPreviewHost />
      <GuestSaveHost />
    </>
  );
}
