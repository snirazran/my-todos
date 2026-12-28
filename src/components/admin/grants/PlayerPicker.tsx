'use client';

import { useEffect, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { PondButton } from '@/components/admin/kit';
import { FlyAmount } from '@/components/ui/FlyAmount';
import { cn } from '@/lib/utils';
import type { Player } from './grants';

export type RecentPlayer = { id: string; name: string };

export function PlayerPicker({ player, recent, opening, onPick, onClear }: {
  player: Player | null;
  recent: RecentPlayer[];
  opening: string | null;
  onPick: (player: { id: string; name: string } | Player) => void;
  onClear: () => void;
}) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<{ query: string; users: Player[] | null } | null>(null);
  const wanted = query.trim();

  useEffect(() => {
    if (wanted.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/grants/users?q=${encodeURIComponent(wanted)}`, {
          credentials: 'include',
          signal: controller.signal,
        });
        if (!res.ok) throw new Error();
        const { users } = await res.json();
        setResult({ query: wanted, users: users ?? [] });
      } catch {
        if (!controller.signal.aborted) setResult({ query: wanted, users: null });
      }
    }, 250);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [wanted]);

  if (player) {
    return (
      <div className="flex items-center gap-3">
        <Avatar name={player.name} className="size-11 text-base" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2">
            <span className="truncate text-[15px] font-black" dir="auto">{player.name}</span>
            <Tags player={player} />
          </p>
          <p className="truncate text-[13px] font-medium text-muted-foreground" title={player.id}>
            {player.email ?? (player.friendCode ? `Friend code ${player.friendCode}` : player.id)}
          </p>
        </div>
        <FlyAmount amount={player.flies} size={14} className="hidden font-black sm:inline-flex" />
        <PondButton variant="secondary" size="sm" onClick={() => { setQuery(''); onClear(); }}>Change</PondButton>
      </div>
    );
  }

  const ready = wanted.length >= 2 && result?.query === wanted ? result : null;
  const users = ready?.users ?? [];

  return (
    <div>
      <label className="flex h-11 items-center gap-2 rounded-xl border border-border bg-background px-3 focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15">
        <Search className="size-4 shrink-0 text-muted-foreground" />
        <input
          id="grant-player"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing && users[0]) onPick(users[0]);
          }}
          placeholder="Name, email or friend code"
          aria-label="Find a player"
          autoComplete="off"
          dir="auto"
          className="h-full min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none placeholder:text-muted-foreground"
        />
        {wanted.length >= 2 && !ready && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
      </label>
      {ready && users.length > 0 && (
        <div className="mt-2 max-h-80 overflow-y-auto">
          {users.map((user) => (
            <button
              key={user.id}
              type="button"
              onClick={() => onPick(user)}
              className="flex min-h-14 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-muted/60"
            >
              <Avatar name={user.name} className="size-9 text-sm" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-sm font-black" dir="auto">{user.name}</span>
                  <Tags player={user} />
                </span>
                <span className="block truncate text-[12.5px] font-medium text-muted-foreground">{user.email ?? user.friendCode ?? user.id}</span>
              </span>
              <FlyAmount amount={user.flies} size={13} className="shrink-0 font-black text-muted-foreground" />
            </button>
          ))}
        </div>
      )}
      {ready && users.length === 0 && (
        <p role="status" className="px-1 pt-3 text-[13px] font-semibold text-muted-foreground">
          {ready.users ? `Nobody matches “${wanted}”.` : 'The search failed. Check your connection and try again.'}
        </p>
      )}
      {wanted.length < 2 && recent.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[12.5px] font-bold text-muted-foreground">Recent</span>
          {recent.map((entry) => (
            <button
              key={entry.id}
              type="button"
              disabled={opening !== null}
              onClick={() => onPick(entry)}
              className="inline-flex min-h-10 max-w-48 items-center gap-2 rounded-full border border-border bg-background py-1 pl-1.5 pr-3 text-[13px] font-black transition-colors hover:bg-muted/60 disabled:opacity-60"
            >
              {opening === entry.id
                ? <Loader2 className="m-1 size-5 animate-spin text-muted-foreground" />
                : <Avatar name={entry.name} className="size-7 text-xs" />}
              <span className="truncate" dir="auto">{entry.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span aria-hidden className={cn('grid shrink-0 place-items-center rounded-full bg-primary/15 font-black text-primary', className)}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function Tags({ player }: { player: Player }) {
  return (
    <>
      {player.isPremium && <span className="shrink-0 rounded-md bg-primary px-1.5 py-0.5 text-[10.5px] font-black leading-none text-primary-foreground">Plus</span>}
      {player.isGuest && <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[10.5px] font-black leading-none text-muted-foreground">Guest</span>}
    </>
  );
}
