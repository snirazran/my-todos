'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { UserPlus, X, Check, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/Icon';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { LeagueFrogFace } from '@/components/ui/BuddyBadge';
import {
  PondSectionHeader,
  POND_PILL,
  POND_ROW,
} from '@/components/ui/friends/PondSocial';
import type { FriendSuggestion } from '@/app/api/friends/suggestions/route';

const fetcher = async (url: string) => {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error || `Request failed (${res.status})`);
  return body;
};

export function FriendSuggestionsRow({
  enabled,
  variant = 'page',
  title = 'People you may know',
  subtitle = 'Add them and you both start filling each other’s pond',
  tone = 'default',
  className,
}: {
  enabled: boolean;
  /** `embedded` drops the outer spacing so it can sit inside a sheet. */
  variant?: 'page' | 'embedded' | 'section';
  /** `inverted` reads on a dark panel instead of the page background. */
  tone?: 'default' | 'inverted';
  title?: string;
  subtitle?: string;
  className?: string;
}) {
  const inverted = tone === 'inverted';
  const { data, error, isLoading, mutate } = useSWR<{
    suggestions: FriendSuggestion[];
  }>(enabled ? '/api/friends/suggestions' : null, fetcher, {
    revalidateOnFocus: false,
  });
  const [sentTo, setSentTo] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);

  const suggestions = data?.suggestions ?? [];

  // A blank space taught nobody anything — when the fetch fails, say so and
  // offer the retry instead of rendering nothing.
  if (error) {
    return (
      <div
        className={cn(variant === 'page' ? 'mt-5 w-full' : 'w-full', className)}
      >
        <div
          className={cn(
            'flex items-center justify-between gap-3 rounded-[18px] px-4 py-3',
            inverted
              ? 'bg-[color:var(--pond-chip)] ring-1 ring-inset ring-[color:var(--pond-chip-line)]'
              : 'border border-border/50 bg-card/40',
          )}
        >
          <p
            className={cn(
              'text-xs font-semibold',
              inverted
                ? 'text-[color:var(--pond-ink-muted)]'
                : 'text-muted-foreground',
            )}
          >
            Couldn&apos;t load suggestions.
          </p>
          <button
            type="button"
            onClick={() => mutate()}
            className={cn(
              'shrink-0 rounded-lg px-2 py-1 text-xs font-black transition-colors',
              inverted
                ? 'text-[color:var(--pond-eyebrow)] hover:bg-[color:var(--pond-chip-hover)]'
                : 'text-[#447d3f] hover:bg-[#447d3f]/10',
            )}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!suggestions.length || isLoading) return null;

  const dismiss = async (userId: string) => {
    mutate(
      (curr) =>
        curr
          ? {
              suggestions: curr.suggestions.filter((s) => s.userId !== userId),
            }
          : curr,
      { revalidate: false },
    );
    await fetch('/api/friends/suggestions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dismissUserId: userId }),
    });
  };

  const sendRequest = async (userId: string) => {
    if (busyId || sentTo.has(userId)) return;
    setBusyId(userId);
    try {
      const res = await fetch('/api/friends/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toUserId: userId, source: 'suggestion' }),
      });
      if (res.ok) {
        setSentTo((prev) => new Set(prev).add(userId));
      }
    } finally {
      setBusyId(null);
    }
  };

  const reasonLabel = (s: FriendSuggestion) => {
    if (s.reason === 'inviter') return 'They invited you to Frogress';
    if (s.reason === 'invitee') return 'They joined from your invite';
    if (s.reason === 'sibling')
      return s.viaName
        ? `Also joined from ${s.viaName}’s invite`
        : 'Joined from the same invite';
    const names = s.mutualNames.join(', ');
    if (s.mutualCount > s.mutualNames.length)
      return `Friends with ${names} +${s.mutualCount - s.mutualNames.length}`;
    return `Friends with ${names}`;
  };

  if (variant === 'section') {
    return (
      <section className={className} aria-labelledby="pond-suggestions">
        <PondSectionHeader
          id="pond-suggestions"
          title={title}
          count={String(suggestions.length)}
        />
        <ul className="flex flex-col gap-2 md:grid md:grid-cols-2">
          {suggestions.map((s) => {
            const sent = sentTo.has(s.userId);
            return (
              <li
                key={s.userId}
                className={cn(
                  'flex min-w-0 items-center gap-3 py-2 pl-2 pr-1.5',
                  POND_ROW,
                )}
              >
                <LeagueFrogFace indices={s.indices} />
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={cn(
                        'truncate text-[17px] font-semibold leading-snug text-foreground',
                        s.premium && 'plus-name-shimmer',
                      )}
                    >
                      {s.name || s.frogName}
                    </span>
                    {s.premium && (
                      <Icon
                        name="frogPlus"
                        label="Frogress Plus"
                        className="h-5 w-5 shrink-0"
                      />
                    )}
                  </span>
                  <span className="mt-0.5 block truncate text-[12.5px] font-semibold text-muted-foreground md:text-[13px]">
                    {reasonLabel(s)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => sendRequest(s.userId)}
                  disabled={busyId === s.userId || sent}
                  aria-label={
                    sent
                      ? `Request sent to ${s.name || s.frogName}`
                      : `Add ${s.name || s.frogName}`
                  }
                  className={cn(
                    POND_PILL,
                    'touch-manipulation px-3 transition-[transform,background-color] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    sent
                      ? 'bg-primary/[0.12] text-primary'
                      : 'bg-primary text-primary-foreground shadow-[inset_0_-2px_0_rgba(0,0,0,0.12)]',
                  )}
                >
                  {busyId === s.userId ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : sent ? (
                    <>
                      <Check className="h-4 w-4" strokeWidth={3} />
                      Sent
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" strokeWidth={2.5} />
                      Add
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => dismiss(s.userId)}
                  aria-label={`Hide ${s.name || s.frogName} for now`}
                  title="Hide for now"
                  className="grid h-9 w-8 shrink-0 place-items-center rounded-full text-muted-foreground/60 transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  return (
    <div
      className={cn(variant === 'page' ? 'mt-5 w-full' : 'w-full', className)}
    >
      <div className="mb-2.5 px-1.5">
        <h2
          className={cn(
            'font-black tracking-tight',
            variant === 'page' ? 'text-lg' : 'text-base',
            inverted ? 'text-[color:var(--pond-ink)]' : 'text-foreground',
          )}
        >
          {title}
        </h2>
        <p
          className={cn(
            'text-[11px] font-bold',
            inverted
              ? 'text-[color:var(--pond-ink-muted)]'
              : 'text-muted-foreground',
          )}
        >
          {subtitle}
        </p>
      </div>
      <div
        className={cn(
          'w-full overflow-hidden rounded-[18px]',
          inverted ? '' : 'border border-border/50 bg-card/40 p-1.5 shadow-sm',
        )}
      >
        <ul className="flex flex-col gap-1.5 lg:grid lg:grid-cols-2 lg:gap-2">
          {suggestions.map((s) => {
            const sent = sentTo.has(s.userId);
            return (
              <li
                key={s.userId}
                className={cn(
                  'relative flex items-center gap-2 rounded-2xl py-1.5 pl-1.5 pr-2 sm:gap-2.5',
                  inverted
                    ? 'bg-[color:var(--pond-chip)] ring-1 ring-inset ring-[color:var(--pond-chip-line)]'
                    : 'border border-border/50 bg-card',
                )}
              >
                <div className="flex h-[64px] w-[80px] shrink-0 items-end justify-center overflow-hidden sm:h-[76px] sm:w-[96px]">
                  <FrogSnapshot
                    className="h-[130%] w-[130%] object-contain"
                    indices={s.indices}
                    width={120}
                    height={120}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      'flex items-center gap-1 text-sm font-bold leading-tight tracking-tight',
                      inverted
                        ? 'text-[color:var(--pond-ink)]'
                        : 'text-foreground',
                    )}
                  >
                    <span
                      className={cn(
                        'truncate',
                        s.premium && 'plus-name-shimmer',
                      )}
                    >
                      {s.name || s.frogName}
                    </span>
                    {s.premium && (
                      <Icon
                        name="frogPlus"
                        label="Frogress Plus"
                        className="h-5 w-5 shrink-0"
                      />
                    )}
                  </p>
                  <p
                    className={cn(
                      'truncate text-xs font-medium',
                      inverted
                        ? 'text-[color:var(--pond-ink-muted)]'
                        : 'text-muted-foreground',
                    )}
                  >
                    {reasonLabel(s)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => sendRequest(s.userId)}
                  disabled={busyId === s.userId || sent}
                  className={cn(
                    'flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-black transition-colors',
                    sent &&
                      inverted &&
                      'bg-[color:var(--pond-chip)] text-[color:var(--pond-eyebrow)] ring-1 ring-inset ring-[color:var(--pond-chip-line)]',
                    sent &&
                      !inverted &&
                      'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400',
                    !sent &&
                      inverted &&
                      'bg-[color:var(--pond-accent-2)] text-[color:var(--pond-accent-2-ink)] shadow-[0_3px_0_0_var(--pond-accent-2-shadow)] hover:bg-[color:var(--pond-accent-2-hover)] active:translate-y-0.5 active:shadow-none',
                    !sent &&
                      !inverted &&
                      'bg-[#447d3f] text-white shadow-[0_3px_0_0_#2c511a] hover:bg-[#5aa354] active:translate-y-0.5 active:shadow-none',
                  )}
                >
                  {busyId === s.userId ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : sent ? (
                    <>
                      <Check className="h-4 w-4" strokeWidth={3} />
                      Sent
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" strokeWidth={2.5} />
                      Add
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => dismiss(s.userId)}
                  aria-label={`Hide ${s.name || s.frogName} for now`}
                  title="Hide for now"
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors',
                    inverted
                      ? 'text-[color:var(--pond-ink-faint)] hover:bg-[color:var(--pond-chip-hover)] hover:text-[color:var(--pond-ink)]'
                      : 'text-muted-foreground/60 hover:bg-muted hover:text-foreground',
                  )}
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
