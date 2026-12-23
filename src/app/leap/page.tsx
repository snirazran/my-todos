'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/auth/AuthContext';
import { LeapLeaguePage, LeapPageSkeleton } from '@/components/leap/LeapLeagueCard';

export default function LeapPage() {
  const { user, loading } = useAuth();

  useEffect(() => {
    const mainScroll = document.getElementById('main-scroll');
    if (mainScroll) mainScroll.scrollTop = 0;
  }, []);

  return (
    <main className="min-h-full bg-background md:min-h-[100dvh]">
      {loading ? (
        <LeapPageSkeleton />
      ) : user ? (
        <LeapLeaguePage />
      ) : (
        <div className="mx-auto max-w-[28rem] px-6 pt-[calc(6rem+env(safe-area-inset-top))] text-center">
          <h1 className="text-[22px] font-black tracking-tight text-foreground">Sign in to join a league</h1>
          <p className="mt-2 text-[14px] font-semibold text-muted-foreground">
            Finish tasks to earn gifts and climb the Lily leagues.
          </p>
          <Link
            href="/login"
            className="mt-5 inline-flex h-11 items-center rounded-[14px] bg-primary px-6 text-[15px] font-black text-primary-foreground shadow-[0_4px_0_#34631f] transition-transform duration-100 active:translate-y-[3px] active:shadow-none"
          >
            Sign in
          </Link>
        </div>
      )}
    </main>
  );
}
