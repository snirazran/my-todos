'use client';

import useSWR from 'swr';
import { useAuth } from '@/components/auth/AuthContext';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function useAiConnections() {
  const { user } = useAuth();
  const { data } = useSWR<{ connections: unknown[] }>(
    user ? '/api/tokens' : null,
    fetcher,
    { revalidateOnFocus: true },
  );
  return { aiConnections: data?.connections?.length ?? 0 };
}
