'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import pond from '@/components/auth/FirstPond.module.css';
import { useAuthPond } from '@/components/auth/AuthSplitScene';
import { useNotification } from '@/components/providers/NotificationProvider';
import { clearOnboardingDraft } from '@/lib/onboardingDraft';

export default function WelcomePage() {
  const router = useRouter();
  const { showNotification } = useNotification();
  const [loading, setLoading] = useState(false);
  const { frogReady, catchFly } = useAuthPond();

  useEffect(() => {
    if (frogReady) router.prefetch('/onboarding');
  }, [router, frogReady]);

  const handleHatch = async () => {
    setLoading(true);
    await catchFly(() => {
      try {
        clearOnboardingDraft();
        router.push('/onboarding');
      } catch (err) {
        showNotification(err instanceof Error ? err.message : 'Could not start your frog');
        setLoading(false);
        throw err;
      }
    }, true);
  };

  return (
    <div className={`${pond.enter} flex w-full max-w-[448px] flex-1 flex-col items-center px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[var(--shore)] short:pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:justify-center lg:py-16`}>
      <div className="my-auto py-4 text-center short:py-3 lg:my-0 lg:pb-10">
        <h1 className="text-balance text-[32px] font-bold leading-[1.1] tracking-tight short:text-[26px] lg:text-[40px]">
          Let’s make today <span className="text-primary">feel doable.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-[22rem] text-balance text-[16px] font-medium leading-[1.5] text-muted-foreground short:mt-2 short:text-[14px]">
          I’ll help you pick one thing on your <span className="whitespace-nowrap">to-do</span> list. Check it off and I’ll catch a fly!
        </p>
      </div>
      <div className="w-full space-y-2">
        <button
          onClick={handleHatch}
          disabled={loading}
          className="flex h-14 w-full items-center justify-center rounded-[18px] bg-primary text-[17px] font-bold text-primary-foreground shadow-[0_4px_0_0_#16432f] transition-[transform,box-shadow,filter] hover:brightness-105 active:translate-y-1 active:shadow-none disabled:cursor-wait"
        >
          {loading ? <Loader2 aria-label="Meeting your frog" className="size-5 animate-spin" /> : 'Meet my frog'}
        </button>
        <Link href="/login" aria-disabled={loading} onClick={(event) => { if (loading) event.preventDefault(); }} className="flex min-h-12 items-center justify-center gap-1.5 text-sm font-medium text-muted-foreground">
          Already have a frog? <span className="font-bold text-primary hover:underline">Sign in</span>
        </Link>
      </div>
    </div>
  );
}
