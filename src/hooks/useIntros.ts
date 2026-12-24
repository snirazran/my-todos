'use client';

import useSWR from 'swr';
import { useAuth } from '@/components/auth/AuthContext';

export type IntroKey =
  | 'bellyFull'
  | 'frogodoro'
  | 'savedTask'
  | 'quickAddNl'
  | 'quickAddTagEdit'
  | 'firstRun'
  | 'firstHome'
  | 'tapToWear'
  | 'tryOn'
  | 'fliesRescale'
  | 'backgroundsRefund'
  | 'companion'
  | 'trainNotes';

type IntrosResponse = {
  seenIntros?: Partial<Record<IntroKey, boolean>>;
  backgroundRefundFlies?: number;
};

const INTROS_KEY = '/api/user/intros';

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Request failed');
  return res.json() as Promise<IntrosResponse>;
};

// One-time explainer flags, persisted server-side so they never repeat across
// devices. `seenIntros` is undefined until loaded — callers must treat that
// as "don't show yet", not "not seen".
export function useIntros(enabled: boolean) {
  const { user } = useAuth();
  const { data, mutate, isLoading } = useSWR<IntrosResponse>(
    enabled && user ? [INTROS_KEY, user.uid] : null,
    () => fetcher(INTROS_KEY),
    { revalidateOnFocus: false },
  );

  const markIntroSeen = (intro: IntroKey) => {
    void mutate(
      (current) => ({
        ...current,
        seenIntros: { ...(current?.seenIntros ?? {}), [intro]: true },
      }),
      { revalidate: false },
    );
    void fetch(INTROS_KEY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ intro }),
    }).catch(() => {});
  };

  return {
    isLoading,
    seenIntros: data?.seenIntros,
    backgroundRefundFlies: data?.backgroundRefundFlies ?? 0,
    markIntroSeen,
  };
}
