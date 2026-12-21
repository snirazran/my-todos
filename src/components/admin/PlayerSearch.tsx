'use client';

import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';

type Player = { id: string; name: string; email: string | null; friendCode: string | null };

export function PlayerSearch({ query, open }: { query: string; open: (id: string) => void }) {
  const [result, setResult] = useState<{ query: string; users: Player[] | null }>();
  useEffect(() => {
    if (query.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch('/api/admin/grants/users?q=' + encodeURIComponent(query), {
          signal: controller.signal, credentials: 'include', cache: 'no-store',
        });
        if (!response.ok) throw new Error();
        const { users } = await response.json();
        if (!controller.signal.aborted) setResult({ query, users });
      } catch {
        if (!controller.signal.aborted) setResult({ query, users: null });
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const message = query.length < 2 ? 'Enter at least two characters to find a player.'
    : result?.query !== query ? 'Searching…'
    : !result.users ? 'Search failed. Check your connection and try again.'
    : !result.users.length ? 'No players found.' : null;
  if (message) return <p role="status" className="p-4 text-sm text-muted-foreground">{message}</p>;
  return (
    <div className="min-h-0 overflow-y-auto overscroll-contain px-2">
      {result?.users?.map(player => (
        <button key={player.id} onClick={() => open(player.id)}
          className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-left text-sm hover:bg-muted focus-visible:outline-offset-[-2px]">
          <span className="min-w-0">
            <strong className="block truncate">{player.name}</strong>
            <span className="block truncate text-[13px] text-muted-foreground">{player.email || player.friendCode || player.id}</span>
          </span>
          <ChevronRight className="size-4 shrink-0" />
        </button>
      ))}
    </div>
  );
}
