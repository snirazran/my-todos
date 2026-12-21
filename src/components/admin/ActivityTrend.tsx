'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { ActivityDay, UsageOverview } from '@/lib/analytics/overview';
import { cn } from '@/lib/utils';

export const integer = new Intl.NumberFormat('en-US');
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
export const formatDay = (date: string) => shortDate.format(new Date(date));
const compact = new Intl.NumberFormat('en-US', { notation: 'compact' });

const metrics = {
  active: 'Active users',
  returned: 'Back from the day before',
  finishers: 'Users who finished a task',
  tasks: 'Tasks completed',
  signups: 'New accounts',
};
type Metric = keyof typeof metrics;

export function ActivityTrend({ data, initialLength }: { data: UsageOverview; initialLength: number }) {
  const [length, setLength] = useState(initialLength);
  const [metric, setMetric] = useState<Metric>('active');
  const [selected, select] = useState<number | null>(null);
  const index = selected ?? length - 1;
  const current = data.trend.slice(-length);
  const prior = data.trend.slice(-2 * length, -length);
  const value = (day: ActivityDay) => {
    if (metric === 'signups') return day.signups;
    if (!data.firstDate || day.date < data.firstDate || (metric === 'returned' && day.date === data.firstDate)) return null;
    return day[metric];
  };
  const max = Math.max(1, ...current.concat(prior).map(day => value(day) ?? 0));
  const unit = Math.max(1, 10 ** Math.floor(Math.log10(max / 4)) / 2);
  const step = Math.ceil(max / 4 / unit) * unit;
  const ceiling = Math.max(4, step * 4);
  const x = (i: number) => 100 * i / (length - 1);
  const y = (n: number) => 100 - 100 * n / ceiling;
  const line = (series: ActivityDay[]) => series.map((day, i) => {
    const n = value(day);
    if (n === null) return '';
    return (i === 0 || value(series[i - 1]) === null ? 'M' : 'L') + x(i) + ',' + y(n);
  }).join(' ');
  const describe = (day: ActivityDay) => {
    const n = value(day);
    return formatDay(day.date) + ' · ' + (n === null ? 'No data' : integer.format(n));
  };
  const point = value(current[index]);
  function inspect(event: React.PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
    select(Math.round(fraction * (length - 1)));
  }

  return (
    <section aria-label="Daily trend" className="min-w-0 md:col-start-2 md:row-span-2 md:row-start-1">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 className="text-lg font-bold tracking-tight sm:text-xl">Daily trend</h2>
        <div role="group" aria-label="Trend length" className="flex rounded-xl bg-muted p-1">
          {[7, 30].map(n => (
            <button key={n} aria-pressed={length === n} onClick={() => { setLength(n); select(null); }}
              className={cn('min-h-11 rounded-lg px-3 text-[13px] font-semibold sm:min-h-9', length === n ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
              {n} days
            </button>
          ))}
        </div>
      </div>
      <div className="relative mt-2">
        <select aria-label="Trend metric" className="h-11 w-full appearance-none rounded-xl border border-border bg-card pl-3 pr-9 text-base font-semibold focus-visible:outline-primary"
          value={metric} onChange={event => { setMetric(event.target.value as Metric); select(null); }}>
          {Object.entries(metrics).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-3 size-5 text-muted-foreground" />
      </div>
      <div className="mb-5 mt-3 flex flex-wrap justify-between gap-x-2 gap-y-1 text-[13px] font-semibold">
        <span className="flex items-center gap-2 text-primary"><span className="w-5 border-t-[3px] border-current" />{describe(current[index])}</span>
        <span className="flex items-center gap-2 text-muted-foreground"><span className="w-5 border-t-2 border-dashed border-current" />{describe(prior[index])}</span>
      </div>
      {current.every(day => value(day) === null) ? (
        <div className="grid h-44 place-items-center rounded-xl bg-muted px-6 text-center text-sm">No complete days available for this metric yet.</div>
      ) : (
        <div className="relative ml-10 mr-2 h-40 sm:h-48">
          {[0, 1, 2, 3, 4].map(i => (
            <div key={i} className="absolute inset-x-0 border-t border-border/70" style={{ bottom: i * 25 + '%' }}>
              <span className="absolute right-full mr-2 -translate-y-1/2 text-xs text-muted-foreground">{compact.format(ceiling * i / 4)}</span>
            </div>
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 h-full w-full overflow-visible fill-none">
            <path d={line(prior)} className="stroke-muted-foreground" strokeDasharray="5 5" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            <path d={line(current)} className="stroke-primary" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="absolute inset-y-0 w-px bg-primary/30" style={{ left: x(index) + '%' }}>
            {point !== null && <span className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-primary ring-1 ring-primary"
              style={{ top: y(point) + '%' }} />}
          </div>
          <div role="slider" tabIndex={0} aria-label={metrics[metric] + ' by day'} aria-valuemin={1} aria-valuemax={length} aria-valuenow={index + 1}
            aria-valuetext={describe(current[index]) + ', compared with ' + describe(prior[index])}
            className="absolute inset-0 cursor-crosshair touch-pan-y focus-visible:outline-primary focus-visible:outline-offset-4"
            onKeyDown={event => {
              const keys: Record<string, number> = { ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1, ArrowUp: index + 1, Home: 0, End: length - 1 };
              if (!(event.key in keys)) return;
              event.preventDefault();
              select(Math.max(0, Math.min(length - 1, keys[event.key])));
            }}
            onPointerDown={event => {
              event.currentTarget.setPointerCapture(event.pointerId);
              inspect(event);
            }}
            onPointerMove={inspect} />
          <div className="absolute inset-x-0 top-full mt-3 flex justify-between text-xs text-muted-foreground">
            {[0, Math.floor((length - 1) / 2), length - 1].map(i => <span key={i}>{formatDay(current[i].date)}</span>)}
          </div>
        </div>
      )}
      <p className="mt-11 text-xs leading-relaxed text-muted-foreground">Full days vs. the previous {length} days (dashed). Tap or drag to compare dates.</p>
    </section>
  );
}
