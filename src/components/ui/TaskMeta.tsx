import React from 'react';
import {
  Bell,
  CalendarDays,
  Clock,
  Coffee,
  Flame,
  ListChecks,
  StickyNote,
  Timer,
} from 'lucide-react';
import { formatFocusSpan } from '@/components/ui/TaskAdornments';
import { BonusChip } from '@/components/ui/bonus/BonusChip';
import type { StreakBonusAhead } from '@/lib/bonus/types';
import { cn } from '@/lib/utils';

export type TaskMetaTag = { id: string; name: string; color?: string };

export function TaskMeta({
  startTime,
  endTime,
  reminder,
  tags,
  streak,
  calendarEventId,
  hasNotes,
  checklist,
  isNext = false,
  isDone = false,
  compact = false,
  className,
}: {
  startTime?: string;
  endTime?: string;
  reminder?: string | boolean | null;
  tags?: TaskMetaTag[];
  streak?: number;
  calendarEventId?: string | null;
  hasNotes?: boolean;
  checklist?: { done: number; total: number } | null;
  isNext?: boolean;
  isDone?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const items: { key: string; node: React.ReactNode }[] = [];
  const iconSize = compact ? 'h-3 w-3' : 'h-3 w-3 md:h-3.5 md:w-3.5';
  const flagSize = compact ? 'h-3 w-3' : 'h-3.5 w-3.5';

  if (startTime) {
    const TimeIcon = reminder ? Bell : Clock;
    const highlight = isNext && !isDone;
    items.push({
      key: 'time',
      node: (
        <span
          className={cn(
            'inline-flex items-center gap-1 tabular-nums',
            highlight && 'text-primary',
          )}
        >
          {highlight ? (
            <span
              className={cn(
                'mr-0.5 font-black uppercase tracking-wide',
                compact ? 'text-[10px]' : 'text-[11px] md:text-[12px]',
              )}
            >
              Next
            </span>
          ) : (
            <TimeIcon className={cn(iconSize, 'flex-shrink-0')} />
          )}
          {endTime && endTime !== startTime
            ? `${startTime}–${endTime}`
            : startTime}
        </span>
      ),
    });
  }

  for (const tag of tags ?? []) {
    items.push({
      key: `tag-${tag.id}`,
      node: (
        <span className="inline-flex min-w-0 items-center">
          <span className="truncate">{tag.name}</span>
        </span>
      ),
    });
  }

  if ((streak ?? 0) > 0) {
    items.push({
      key: 'streak',
      node: (
        <span
          className="inline-flex flex-shrink-0 items-center gap-0.5 text-orange-500 dark:text-orange-400"
          title={`${streak} in a row`}
        >
          <Flame className={flagSize} fill="currentColor" />
          <span className="font-black tabular-nums">{streak}</span>
        </span>
      ),
    });
  }

  if (calendarEventId || hasNotes || (checklist && checklist.total > 0)) {
    items.push({
      key: 'flags',
      node: (
        <span className="inline-flex items-center gap-1.5 text-muted-foreground/70">
          {calendarEventId && (
            <CalendarDays
              aria-label="From your calendar"
              className={cn(flagSize, 'text-blue-500 dark:text-blue-400')}
            />
          )}
          {hasNotes && (
            <StickyNote aria-label="Has notes" className={flagSize} />
          )}
          {checklist && checklist.total > 0 && (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 tabular-nums',
                checklist.done === checklist.total && 'text-primary',
              )}
            >
              <ListChecks aria-label="Checklist" className={flagSize} />
              {checklist.done}/{checklist.total}
            </span>
          )}
        </span>
      ),
    });
  }

  if (items.length === 0) return null;

  return (
    <div
      className={cn(
        'flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 font-semibold text-muted-foreground',
        compact
          ? 'text-[11.5px] leading-[18px]'
          : 'text-[12px] leading-5 md:text-[13px]',
        className,
      )}
    >
      {items.map((item, i) => (
        <React.Fragment key={item.key}>
          {i > 0 && (
            <span aria-hidden="true" className="text-muted-foreground/40">
              ·
            </span>
          )}
          {item.node}
        </React.Fragment>
      ))}
    </div>
  );
}

export function TaskMetaLine({
  tags,
  startTime,
  endTime,
  isNext = false,
  isDone = false,
  activePhase = null,
  fromCalendar = false,
  focusSeconds = 0,
  streak = 0,
  streakBonus,
  trailing,
  className,
}: {
  tags?: TaskMetaTag[];
  startTime?: string;
  endTime?: string;
  isNext?: boolean;
  isDone?: boolean;
  activePhase?: 'focus' | 'break' | null;
  fromCalendar?: boolean;
  focusSeconds?: number;
  streak?: number;
  streakBonus?: StreakBonusAhead;
  trailing?: React.ReactNode;
  className?: string;
}) {
  const tag = tags?.[0];
  const more = (tags?.length ?? 0) - 1;
  const hasTime = !!(startTime || activePhase);
  const streakOnly = !tag && !hasTime && !fromCalendar && !focusSeconds && !trailing;
  if (streakOnly && streak <= 0 && !streakBonus) return null;

  const TimeIcon = fromCalendar ? CalendarDays : Clock;
  const PhaseIcon = activePhase === 'break' ? Coffee : Timer;
  const streakLabel = `${streak} in a row`;

  return (
    <span
      className={cn(
        'mt-1 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold leading-[18px] tabular-nums text-foreground/65 narrow:gap-x-2',
        className,
      )}
    >
      {activePhase ? (
        <span className={cn(
          'inline-flex items-center gap-1 font-bold',
          activePhase === 'break' ? 'text-sky-700 dark:text-sky-400' : 'text-primary',
        )}>
          <PhaseIcon aria-hidden className="size-3.5" strokeWidth={2.5} />
          {activePhase === 'break' ? 'Break' : 'Focus'}
        </span>
      ) : startTime ? (
        <span
          dir="ltr"
          className={cn('inline-flex items-center gap-1 whitespace-nowrap', isNext && !isDone && 'font-bold text-primary')}
        >
          <TimeIcon
            aria-label={fromCalendar ? 'From your calendar' : undefined}
            aria-hidden={!fromCalendar}
            className="size-3.5"
            strokeWidth={2.25}
          />
          {endTime && endTime !== startTime ? `${startTime}–${endTime}` : startTime}
        </span>
      ) : null}
      {fromCalendar && (!startTime || activePhase) && (
        <CalendarDays aria-label="From your calendar" className="size-3.5" strokeWidth={2.25} />
      )}

      {(tag || streak > 0) && (
        <span className="inline-flex min-w-0 max-w-full items-center gap-2">
          {tag && (
            <span
              title={tags?.map(({ name }) => name).join(', ')}
              className={cn('inline-flex min-w-0 max-w-full items-center gap-1 rounded-md bg-muted px-1.5', tag.color && 'tag-chip')}
              style={tag.color ? {
                backgroundColor: `color-mix(in srgb, ${tag.color} 13%, transparent)`,
                ['--tag-color' as string]: tag.color,
              } : undefined}
            >
              <bdi className="truncate">{tag.name}</bdi>
              {more > 0 && <span className="shrink-0">+{more}</span>}
            </span>
          )}
          {streak > 0 && (
            <span
              aria-label={streakLabel}
              title={streakLabel}
              className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap"
            >
              <Flame aria-hidden className="size-3.5 fill-current text-orange-500 dark:text-orange-400" />
              {streakOnly ? streakLabel : streak}
            </span>
          )}
        </span>
      )}
      {streakBonus && <BonusChip {...streakBonus} />}
      {focusSeconds > 0 && (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-primary">
          <Clock aria-label="Time focused" className="size-3.5" strokeWidth={2.25} />
          {formatFocusSpan(focusSeconds)}
        </span>
      )}
      {trailing}
    </span>
  );
}
