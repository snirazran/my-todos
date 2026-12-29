'use client';

import { CalendarDays } from 'lucide-react';
import { AdminCard, Chip, Field, inputClass, Notice, NumberInput, Segmented } from '@/components/admin/kit';
import { lastJoinDay, PUZZLE_LIMITS, type PuzzleEvent } from '@/lib/quests/puzzleEvent';
import { shiftYMD } from '@/lib/weekStart';
import { dayCount, dayLabel, eventLength } from './puzzle';

const LENGTHS = [
  { days: 7, label: '1 week' },
  { days: 14, label: '2 weeks' },
  { days: 21, label: '3 weeks' },
  { days: 30, label: '30 days' },
];
const PLAYER_DAYS = [9, 14, 21, 30];
const { minDays, easyDays, maxDays } = PUZZLE_LIMITS;

export function PuzzleTiming({ event, today, onChange }: {
  event: PuzzleEvent;
  today: string;
  onChange: (patch: Partial<PuzzleEvent>) => void;
}) {
  const { startsOn, endsOn, days } = event;
  const length = eventLength(event);
  const valid = !!startsOn && length >= minDays;
  const each = Math.min(days, length);
  const setStart = (next: string) => {
    if (!next) return;
    onChange({ startsOn: next, ...(endsOn && valid && { endsOn: shiftYMD(next, length - 1) }) });
  };

  return (
    <AdminCard title="When it runs" subtitle="Every date follows the player's own clock." icon={<CalendarDays />} tone="sky">
      <div className="grid gap-5">
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field label="Starts on">
            <input type="date" value={startsOn} onChange={(change) => setStart(change.target.value)} className={inputClass} />
          </Field>
          <div className="grid gap-1.5">
            <span className="text-[12px] font-black text-muted-foreground">Ends</span>
            <Segmented
              size="sm"
              value={endsOn === null ? 'open' : 'date'}
              onChange={(next) => onChange({ endsOn: next === 'open' ? null : shiftYMD(startsOn > today ? startsOn : today, Math.max(14, days) - 1) })}
              options={[{ value: 'date', label: 'On a date' }, { value: 'open', label: 'No end date' }]}
            />
            {endsOn !== null && (
              <>
                <input
                  type="date"
                  aria-label="Last day"
                  value={endsOn}
                  min={shiftYMD(startsOn, minDays - 1)}
                  onChange={(change) => change.target.value && onChange({ endsOn: change.target.value })}
                  className={inputClass}
                />
                <span className="flex flex-wrap gap-1.5 [&>button]:min-h-9">
                  {LENGTHS.map((option) => (
                    <Chip key={option.days} active={length === option.days} onClick={() => onChange({ endsOn: shiftYMD(startsOn, option.days - 1) })}>
                      {option.label}
                    </Chip>
                  ))}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="grid gap-1.5">
          <span id="puzzle-days" className="text-[12px] font-black text-muted-foreground">Days each player gets, from their first finished task</span>
          <div role="group" aria-labelledby="puzzle-days" className="flex flex-wrap items-center gap-1.5 [&>button]:min-h-9">
            <NumberInput value={days} min={1} max={maxDays} suffix="days" onChange={(next) => onChange({ days: Math.round(next) })} className="mr-1 !w-32" />
            {PLAYER_DAYS.map((option) => (
              <Chip key={option} active={days === option} onClick={() => onChange({ days: option })}>{option}</Chip>
            ))}
          </div>
        </div>

        {valid && days >= minDays && (
          <p className="rounded-2xl bg-muted/60 px-4 py-3 text-[13.5px] font-semibold leading-relaxed text-foreground">
            {endsOn
              ? <>The event runs for {dayCount(length)}, from {dayLabel(startsOn, today)} to {dayLabel(endsOn, today)}.</>
              : <>The event starts {dayLabel(startsOn, today)} and stays until you turn it off.</>}
            {' '}
            {endsOn && days >= length
              ? 'Everyone has until the event ends.'
              : `Each player has ${dayCount(each)} to finish${endsOn ? ', but never past the last day' : ''}.`}
            {endsOn && ` New players can join until ${dayLabel(lastJoinDay(event)!, today)}.`}
          </p>
        )}
        {!valid && <Notice type="error">The event has to run for at least {minDays} days, so there is time to collect 9 pieces.</Notice>}
        {days < minDays && <Notice type="error">Give each player at least {minDays} days.</Notice>}
        {valid && days >= minDays && each < easyDays && (
          <Notice type="info">
            In {dayCount(each)}, tasks alone give {each} of the 9 pieces. The rest come from finishing all the daily quests, or from flies.
          </Notice>
        )}
      </div>
    </AdminCard>
  );
}
