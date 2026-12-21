'use client';

import { useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { ArrowRight, ChevronRight, RefreshCw } from 'lucide-react';
import { ActivityTrend, formatDay, integer } from '@/components/admin/ActivityTrend';
import type { UsageOverview } from '@/lib/analytics/overview';
import { cn } from '@/lib/utils';

type Period = UsageOverview['periods'][number];

async function fetchOverview(url: string): Promise<UsageOverview> {
  const response = await fetch(url, { credentials: 'include', cache: 'no-store' });
  if (!response.ok) throw new Error('Could not load usage');
  return response.json();
}

export default function AdminOverviewPage() {
  const { data, error, isValidating, mutate } = useSWR('/api/admin/overview', fetchOverview, {
    revalidateOnFocus: true,
    revalidateOnReconnect: true,
    focusThrottleInterval: 60_000,
    shouldRetryOnError: false,
  });
  const [selected, select] = useState(0);
  const period = data?.periods[selected];

  return (
    <div className="mx-auto max-w-[1220px] px-4 pb-12 pt-2 tabular-nums sm:px-7 sm:pt-7 xl:px-10 xl:pt-10">
      <header className="mb-2 flex flex-wrap items-center justify-between gap-x-2 sm:mb-4">
        <h1 className="text-xl font-bold tracking-tight sm:text-3xl">Active users</h1>
        <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground sm:gap-3 sm:text-sm">
          {data && <time dateTime={data.generatedAt}>{formatDay(data.generatedAt)} · {data.generatedAt.slice(11, 16)} UTC</time>}
          <button className="grid size-11 place-items-center rounded-xl text-foreground hover:bg-muted disabled:opacity-60"
            aria-label="Refresh usage" title="Refresh usage" disabled={isValidating} onClick={() => void mutate()}>
            <RefreshCw className={cn('size-[18px]', isValidating && 'motion-safe:animate-spin')} />
          </button>
        </div>
      </header>
      {error && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-x-3 rounded-xl bg-muted px-4 py-2 text-sm">
          {data ? 'Refresh failed. Showing the last update.' : 'Could not load usage.'}
          <button className="min-h-11 font-bold text-primary" disabled={isValidating} onClick={() => void mutate()}>Try again</button>
        </div>
      )}
      {!data && !error && (
        <div role="status" className="space-y-6 motion-safe:animate-pulse">
          <span className="sr-only">Loading usage…</span>
          <div className="h-32 rounded-2xl bg-muted" />
          <div className="h-80 rounded-2xl bg-muted" />
        </div>
      )}
      {data && period && (
        <>
          <div role="group" aria-label="Activity period" className="grid grid-cols-3 overflow-hidden rounded-2xl border border-border bg-card">
            {data.periods.map((item, index) => (
              <button key={item.length} type="button" aria-pressed={index === selected} onClick={() => select(index)}
                className={cn('min-w-0 px-1 py-3 text-center transition-colors focus-visible:outline-offset-[-3px] sm:px-6 sm:py-5 sm:text-left',
                  selected === index ? 'bg-primary/10 text-primary shadow-[inset_0_-3px_0_currentColor]' : 'hover:bg-muted/70')}>
                <span className="block text-[13px] font-semibold sm:text-base">{item.length === 1 ? 'Today' : item.length + ' days'}</span>
                <strong className={cn('my-1 block tracking-tight sm:text-4xl', item.active > 99999 ? 'text-lg' : 'text-2xl')}>
                  {integer.format(item.active)}
                </strong>
                <Delta period={item} />
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs font-medium leading-relaxed text-muted-foreground sm:text-[13px]">
            Today vs. yesterday at the same time. Longer periods end yesterday and compare full days.
          </p>
          {!data.firstDate || data.periods.some(item => item.previous == null) ? (
            <p className="mt-3 rounded-xl bg-muted px-3 py-2 text-[13px]">
              {data.firstDate
                ? 'Activity starts on ' + data.firstDate + '. Partial counts only include tracked days.'
                : 'No account activity recorded yet. Trends will appear as people use the app.'}
            </p>
          ) : null}
          <div className="mt-3 grid gap-5 md:mt-8 md:grid-cols-[minmax(275px,0.85fr)_minmax(0,1.4fr)] md:gap-x-8 md:gap-y-0 xl:gap-x-10">
            <Engagement period={period} />
            <ActivityTrend key={period.length} data={data} initialLength={period.length === 30 ? 30 : 7} />
            <PeriodLinks period={period} />
          </div>
          <footer className="mt-7 flex flex-wrap items-start justify-between gap-x-6 border-t border-border pt-3 text-sm">
            <details className="max-w-xl">
              <summary className="cursor-pointer py-3 font-semibold text-muted-foreground hover:text-foreground">How usage is counted</summary>
              <div className="space-y-2 pb-3 text-[13px] leading-relaxed text-muted-foreground">
                <p>Each account counts once per period. Anonymous visits, passive events and accounts excluded from Statistics are left out. Dates use UTC.</p>
                <p>Returns count people active in both periods. Today’s return rate uses everyone active yesterday. Daily trends compare each day with the day before it.</p>
                <p>One person can finish several tasks. Task totals count completion events, including a task completed again after reopening.</p>
              </div>
            </details>
            <Link href="/admin/statistics" className="inline-flex min-h-11 items-center gap-2 font-bold text-primary hover:underline">
              All statistics <ArrowRight className="size-4" />
            </Link>
          </footer>
        </>
      )}
    </div>
  );
}

function Delta({ period }: { period: Period }) {
  const { active, previous, partial } = period;
  if (previous === null) return <span className="text-xs font-medium">{partial ? 'Partial' : 'No baseline'}</span>;
  const delta = active - previous;
  const change = previous ? new Intl.NumberFormat('en-US', {
    style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 1,
  }).format(delta / previous) : delta ? '+' + integer.format(delta) : 'No change';
  return (
    <span className={cn('block text-xs font-semibold sm:text-sm',
      delta < 0 ? 'text-rose-700 dark:text-rose-300' : delta > 0 ? 'text-emerald-800 dark:text-emerald-300' : 'text-muted-foreground')}>
      {change}<span className="hidden font-medium text-muted-foreground sm:inline"> · was {integer.format(previous)}</span>
    </span>
  );
}

function Engagement({ period }: { period: Period }) {
  const { length, start, end, returned, baseline, finishers, active } = period;
  const today = length === 1;
  const range = '&start=' + start + '&end=' + end;
  const prior = today ? 'yesterday' : 'the prior ' + length + ' days';
  return (
    <section aria-live="polite">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <h2 className="text-lg font-bold tracking-tight sm:text-xl">{today ? 'Today so far' : formatDay(start) + ' – ' + formatDay(end)}</h2>
        <Link href={'/admin/statistics?view=growth' + range} className="inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-primary hover:underline">
          Retention <ChevronRight className="size-4" />
        </Link>
      </div>
      <div className="mt-1 space-y-3 sm:mt-4 sm:space-y-6">
        <Share label={'Back from ' + prior} value={returned} total={baseline} />
        <Share label="Completed a task" value={finishers} total={active} />
      </div>
    </section>
  );
}

function PeriodLinks({ period }: { period: Period }) {
  const { length, start, end, tasks, signups } = period;
  const range = '&start=' + start + '&end=' + end;
  return (
    <section className="md:mt-5">
      <h2 className="mb-2 font-bold md:sr-only">{length === 1 ? 'Today' : formatDay(start) + ' – ' + formatDay(end)}</h2>
      <div className="divide-y divide-border border-y border-border">
        {([['tasks', 'Tasks completed', tasks], ['acquisition', 'New accounts', signups]] as const).map(([view, label, value]) => (
          <Link key={view} href={'/admin/statistics?view=' + view + range}
            className="flex min-h-12 items-center gap-2 text-sm font-medium hover:text-primary">
            {label}<strong className="ml-auto text-base">{integer.format(value)}</strong>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>
        ))}
      </div>
    </section>
  );
}

function Share({ label, value, total }: { label: string; value: number | null; total: number | null }) {
  const percent = total && value !== null ? Math.round(value / total * 1000) / 10 : null;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
        <h3 className="font-semibold">{label}</h3>
        {percent !== null && <strong className="text-lg">{percent}%</strong>}
      </div>
      <div className="my-2 h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-full rounded-full bg-primary" style={{ width: (percent ?? 0) + '%' }} />
      </div>
      <p className="text-[13px] font-medium text-muted-foreground">
        {value === null || total === null ? 'Waiting for a full prior period' : (
          <><strong className="text-foreground">{integer.format(value)}</strong> of {integer.format(total)} active users</>
        )}
      </p>
    </div>
  );
}
