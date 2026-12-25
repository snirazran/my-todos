'use client';

import { useState } from 'react';
import { CheckCircle2, ImagePlus, Loader2 } from 'lucide-react';
import { seasonMonthLabel } from '@/lib/quests/seasonCalendar';
import { cn } from '@/lib/utils';
import { countdown, coverOf, hasDefaultName, missingParts, seasonStatus, type AdminSeason } from './season';

const NEEDS = { picture: 'Needs a picture', items: 'Needs items' };

export function SeasonMonths({ months, seasonFor, activeKey, now, loadingKeys, localArt, onSelect, onDropPictures }: {
  months: string[];
  seasonFor: (monthKey: string) => AdminSeason | undefined;
  activeKey: string;
  now: number;
  loadingKeys: string[];
  localArt: Record<string, string>;
  onSelect: (monthKey: string) => void;
  onDropPictures: (monthKey: string, files: File[]) => void;
}) {
  const [over, setOver] = useState<string | null>(null);
  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
      <div className="grid min-w-[62rem] grid-cols-6 gap-3 lg:min-w-0">
        {months.map((monthKey) => {
          const season = seasonFor(monthKey);
          const status = season ? seasonStatus(season, now) : null;
          const cover = (season && localArt[season.id]) || coverOf(season?.images);
          const missing = cover ? missingParts(season).filter((part) => part !== 'picture') : missingParts(season);
          const loading = loadingKeys.includes(monthKey);
          const active = monthKey === activeKey;
          return (
            <button
              key={monthKey}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(monthKey)}
              onDragOver={(event) => {
                event.preventDefault();
                setOver(monthKey);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(event) => {
                event.preventDefault();
                setOver(null);
                const files = Array.from(event.dataTransfer.files);
                if (files.length > 0) onDropPictures(monthKey, files);
              }}
              className={cn(
                'flex min-w-0 flex-col overflow-hidden rounded-[20px] border-2 bg-card text-left transition',
                active ? 'border-primary' : 'border-border/70 hover:border-primary/40',
                over === monthKey && 'border-primary bg-primary/10',
              )}
            >
              <span className="relative block h-24 w-full bg-muted">
                {cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={cover}
                    alt=""
                    className="size-full object-cover"
                    style={season?.focus ? { objectPosition: `${season.focus.x}% ${season.focus.y}%` } : undefined}
                  />
                ) : (
                  <span className="grid size-full place-items-center text-muted-foreground">
                    <ImagePlus className="size-6" />
                  </span>
                )}
                {loading && (
                  <span className="absolute inset-0 grid place-items-center bg-black/40 text-white">
                    <Loader2 className="size-6 animate-spin" />
                  </span>
                )}
                {status === 'live' && (
                  <span className="absolute left-2 top-2 rounded-lg bg-primary px-2 py-1 text-[11px] font-black leading-none text-primary-foreground">
                    Live
                  </span>
                )}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5 p-3">
                <span className="text-[14px] font-black leading-tight text-foreground">{seasonMonthLabel(monthKey)}</span>
                <span className="truncate text-[12.5px] font-medium text-muted-foreground">
                  {season ? season.name : 'Not started yet'}
                </span>
                <span
                  className={cn(
                    'mt-1.5 inline-flex items-center gap-1 text-[12px] font-black',
                    missing.length ? 'text-amber-700 dark:text-amber-400' : 'text-primary',
                  )}
                >
                  {missing.length ? NEEDS[missing[0]] : <><CheckCircle2 className="size-3.5" /> Ready</>}
                </span>
                {season && (
                  <span className="text-[11.5px] font-medium text-muted-foreground">
                    {hasDefaultName(season) && !missing.length ? 'Still has the automatic name' : countdown(season, status!, now)}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
