import useSWR, { mutate } from 'swr';
import { useAuth } from '@/components/auth/AuthContext';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { COMPANION_NAME_MAX, DEFAULT_COMPANION_NAME } from '@/lib/companion/name';

type Me = { isPremium?: boolean; companionName?: string | null; frogName?: string | null };

export function useCompanion() {
  const { user } = useAuth();
  const { data } = useSWR<Me>(user && !user.isAnonymous ? '/api/user' : null, bootstrapFetcher, {
    revalidateOnFocus: false,
  });
  const given = data?.companionName?.trim() || null;
  return {
    active: !!data?.isPremium,
    name: given ?? DEFAULT_COMPANION_NAME,
    named: !!given,
    frogName: data?.frogName?.trim() || 'your frog',
  };
}

export async function saveCompanionName(value: string) {
  const companionName = value.trim().slice(0, COMPANION_NAME_MAX);
  const res = await fetch('/api/user', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ companionName }),
  });
  if (!res.ok) throw new Error('Save failed');
  await mutate<Me>('/api/user', (current) => (current ? { ...current, companionName } : current), {
    revalidate: false,
  });
}
