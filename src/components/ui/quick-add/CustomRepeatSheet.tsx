'use client';

import React, { useEffect, useState } from 'react';
import { Check, ChevronRight, ChevronUp } from 'lucide-react';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { Wheel } from './Wheel';
import { EndDateCalendarSheet } from './EndDateCalendarSheet';
import { PRIMARY_BUTTON } from './kit';
import {
  dayOfMonthFromYmd,
  formatEndDateLabel,
  parseYmdLocal,
  type RepeatFreq,
  type RepeatRule,
} from './utils';

const EVERY_MAX: Record<RepeatFreq, number> = {
  daily: 100,
  weekly: 52,
  monthly: 12,
};

const UNIT: Record<RepeatFreq, string> = {
  daily: 'day',
  weekly: 'week',
  monthly: 'month',
};

// Pills are shown Mon→Sun; map each to its JS weekday (0=Sun..6=Sat).
const WEEKDAY_PILLS: Array<{ label: string; api: number }> = [
  { label: 'Mon', api: 1 },
  { label: 'Tue', api: 2 },
  { label: 'Wed', api: 3 },
  { label: 'Thu', api: 4 },
  { label: 'Fri', api: 5 },
  { label: 'Sat', api: 6 },
  { label: 'Sun', api: 0 },
];

const TABS: RepeatFreq[] = ['daily', 'weekly', 'monthly'];

type MonthMode = 'date' | 'weekday';
const MONTH_MODES: Array<{ id: MonthMode; label: string }> = [
  { id: 'date', label: 'By date' },
  { id: 'weekday', label: 'By weekday' },
];
const NTH_OPTIONS = [1, 2, 3, 4, -1];
const NTH_NAMES: Record<number, string> = {
  1: 'First',
  2: 'Second',
  3: 'Third',
  4: 'Fourth',
  [-1]: 'Last',
};
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const WEEKDAY_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const PILL_ON = 'bg-[#447d3f] text-white shadow-[0_2px_0_0_#2c511a]';
const PILL_OFF =
  'bg-[hsl(var(--card-raised))] text-foreground/60 shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_2px_0_0_rgba(15,23,42,0.06)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_2px_0_0_rgba(0,0,0,0.3)]';

/**
 * The "Custom…" recurrence builder: 3 tabs (Daily / Weekly / Monthly), each with
 * an "Every N" wheel, a day picker (weekly/monthly) and its own Ends control.
 * Commits the assembled rule via `onSave` when closed.
 */
export function CustomRepeatSheet({
  open,
  onClose,
  initialRule,
  initialEndDate,
  anchorYmd,
  onSave,
  zIndex = 1600,
}: {
  open: boolean;
  onClose: () => void;
  initialRule: RepeatRule | null;
  initialEndDate: string | null;
  /** Date the task sits on — seeds the default weekday / day-of-month. */
  anchorYmd: string;
  onSave: (rule: RepeatRule, endDate: string | null) => void;
  zIndex?: number;
}) {
  const anchorDow = parseYmdLocal(anchorYmd).getDay();
  const anchorDom = dayOfMonthFromYmd(anchorYmd);
  const anchorNth = anchorDom > 28 ? -1 : Math.ceil(anchorDom / 7);

  const [freq, setFreq] = useState<RepeatFreq>('daily');
  const [interval, setInterval] = useState(1);
  const [weekdays, setWeekdays] = useState<number[]>([anchorDow]);
  const [monthdays, setMonthdays] = useState<number[]>([anchorDom]);
  const [monthMode, setMonthMode] = useState<MonthMode>('date');
  const [nth, setNth] = useState(anchorNth);
  const [nthDay, setNthDay] = useState(anchorDow);
  const [endDate, setEndDate] = useState<string | null>(initialEndDate ?? null);

  const [everyExpanded, setEveryExpanded] = useState(false);
  const [endsExpanded, setEndsExpanded] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);

  // Seed from the incoming rule each time the sheet opens.
  useEffect(() => {
    if (!open) return;
    setEveryExpanded(false);
    setEndsExpanded(false);
    setShowCalendar(false);
    setEndDate(initialEndDate ?? null);
    if (initialRule) {
      setFreq(initialRule.freq);
      setInterval(initialRule.interval || 1);
      setWeekdays(
        initialRule.byWeekday?.length ? initialRule.byWeekday : [anchorDow],
      );
      setMonthdays(
        initialRule.byMonthday?.length ? initialRule.byMonthday : [anchorDom],
      );
      setMonthMode(initialRule.nthWeekday ? 'weekday' : 'date');
      setNth(initialRule.nthWeekday?.nth ?? anchorNth);
      setNthDay(initialRule.nthWeekday?.weekday ?? anchorDow);
    } else {
      setFreq('daily');
      setInterval(1);
      setWeekdays([anchorDow]);
      setMonthdays([anchorDom]);
      setMonthMode('date');
      setNth(anchorNth);
      setNthDay(anchorDow);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const buildRule = (): RepeatRule => {
    if (freq === 'weekly') {
      return {
        freq,
        interval,
        byWeekday: (weekdays.length ? weekdays : [anchorDow])
          .slice()
          .sort((a, b) => a - b),
      };
    }
    if (freq === 'monthly' && monthMode === 'weekday') {
      return { freq, interval, nthWeekday: { nth, weekday: nthDay } };
    }
    if (freq === 'monthly') {
      return {
        freq,
        interval,
        byMonthday: (monthdays.length ? monthdays : [anchorDom])
          .slice()
          .sort((a, b) => a - b),
      };
    }
    return { freq, interval };
  };

  const commitAndClose = () => {
    onSave(buildRule(), endDate);
    onClose();
  };

  const switchFreq = (next: RepeatFreq) => {
    if (next === freq) return;
    setFreq(next);
    setInterval(1);
    setEveryExpanded(false);
    // Ends is per-frequency — reset it when changing tabs.
    setEndDate(null);
    setEndsExpanded(false);
    if (next === 'weekly' && weekdays.length === 0) setWeekdays([anchorDow]);
    if (next === 'monthly' && monthdays.length === 0) setMonthdays([anchorDom]);
  };

  const toggleWeekday = (api: number) =>
    setWeekdays((cur) =>
      cur.includes(api) ? cur.filter((d) => d !== api) : [...cur, api],
    );

  const toggleMonthday = (d: number) =>
    setMonthdays((cur) =>
      cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d],
    );

  const everyValue = `${interval} ${UNIT[freq]}${interval > 1 ? 's' : ''}`;
  const items = Array.from({ length: EVERY_MAX[freq] }, (_, i) => i + 1);

  const rowBase =
    'flex h-[60px] w-full items-center justify-between px-4 text-left text-[15px] font-extrabold transition-colors';

  return (
    <>
      <BaseSheet
        open={open}
        onOpenChange={(v) => !v && onClose()}
        zIndex={zIndex}
        className="bg-background ring-1 ring-border/70 sm:mx-4 sm:max-w-[440px]"
      >
        {() => (
          <div className="mx-auto w-full px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-1 sm:pb-6">
            <div className="relative mb-4 flex h-8 items-center justify-center">
              <h2 className="text-[17px] font-black tracking-tight text-foreground">
                Repeat
              </h2>
            </div>

            {/* Tabs */}
            <div className="mb-3 flex rounded-2xl bg-muted/60 p-1">
              {TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => switchFreq(t)}
                  className={`flex-1 rounded-xl py-2.5 text-[14px] font-extrabold capitalize transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] ${
                    freq === t
                      ? 'bg-[hsl(var(--card-raised))] text-foreground shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_2px_0_0_rgba(15,23,42,0.06)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_2px_0_0_rgba(0,0,0,0.3)]'
                      : 'text-muted-foreground'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Every + day picker */}
            <div className="mb-3 overflow-hidden rounded-2xl bg-muted/50">
              <button
                type="button"
                onClick={() => setEveryExpanded((v) => !v)}
                className={`${rowBase} text-foreground`}
              >
                Every
                <span className="flex items-center gap-1.5 text-[15px] font-extrabold text-primary">
                  {everyValue}
                  <ChevronUp
                    className={`h-4 w-4 stroke-[3] transition-transform ${
                      everyExpanded ? '' : 'rotate-180'
                    }`}
                  />
                </span>
              </button>

              {everyExpanded && (
                <>
                  <div className="mx-4 border-t border-border/60" />
                  <div className="px-4 py-2">
                    <Wheel
                      className="mx-auto max-w-[160px]"
                      columns={[
                        {
                          items,
                          value: interval,
                          onChange: (v) => setInterval(v),
                          label: 'Repeat every',
                        },
                      ]}
                    />
                  </div>
                </>
              )}

              {freq === 'weekly' && (
                <>
                  <div className="mx-4 border-t border-border/60" />
                  <div className="flex flex-wrap gap-1.5 px-3 py-3">
                    {WEEKDAY_PILLS.map((d) => {
                      const active = weekdays.includes(d.api);
                      return (
                        <button
                          key={d.api}
                          type="button"
                          onClick={() => toggleWeekday(d.api)}
                          className={`h-10 flex-1 rounded-full text-[12px] font-black transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:translate-y-[2px] ${
                            active
                              ? 'bg-[#447d3f] text-white shadow-[0_2px_0_0_#2c511a]'
                              : 'bg-[hsl(var(--card-raised))] text-foreground/60 shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_2px_0_0_rgba(15,23,42,0.06)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_2px_0_0_rgba(0,0,0,0.3)]'
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {freq === 'monthly' && (
                <>
                  <div className="mx-4 border-t border-border/60" />
                  <div
                    role="radiogroup"
                    aria-label="Monthly pattern"
                    className="mx-3 mt-3 flex rounded-xl bg-background/70 p-1"
                  >
                    {MONTH_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        role="radio"
                        aria-checked={monthMode === m.id}
                        onClick={() => setMonthMode(m.id)}
                        className={`flex-1 rounded-lg py-2 text-[13px] font-extrabold transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] ${
                          monthMode === m.id
                            ? 'bg-[hsl(var(--card-raised))] text-foreground shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_2px_0_0_rgba(15,23,42,0.06)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_2px_0_0_rgba(0,0,0,0.3)]'
                            : 'text-muted-foreground'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  {monthMode === 'date' ? (
                    <div className="grid grid-cols-7 gap-1.5 px-3 py-3">
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => {
                        const active = monthdays.includes(d);
                        return (
                          <button
                            key={d}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleMonthday(d)}
                            className={`grid h-10 place-items-center rounded-full text-[13px] font-black tabular-nums transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:translate-y-[2px] ${
                              active ? PILL_ON : PILL_OFF
                            }`}
                          >
                            {d}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        aria-pressed={monthdays.includes(-1)}
                        onClick={() => toggleMonthday(-1)}
                        className={`col-span-4 grid h-10 place-items-center rounded-full text-[13px] font-black transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:translate-y-[2px] ${
                          monthdays.includes(-1) ? PILL_ON : PILL_OFF
                        }`}
                      >
                        Last day
                      </button>
                    </div>
                  ) : (
                    <div className="px-4 py-2">
                      <Wheel
                        columns={[
                          {
                            items: NTH_OPTIONS,
                            value: nth,
                            onChange: (v) => setNth(v),
                            formatLabel: (v) => NTH_NAMES[v] ?? '',
                            loop: false,
                            label: 'Which one in the month',
                          },
                          {
                            items: WEEKDAY_ORDER,
                            value: nthDay,
                            onChange: (v) => setNthDay(v),
                            formatLabel: (v) => WEEKDAY_LONG[v] ?? '',
                            label: 'Weekday',
                          },
                        ]}
                        selectedClassName="text-[20px] font-extrabold text-primary"
                        itemClassName="text-[16px] font-bold text-muted-foreground/45"
                      />
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Ends */}
            <div className="overflow-hidden rounded-2xl bg-muted/50">
              <button
                type="button"
                onClick={() => setEndsExpanded((v) => !v)}
                className={`${rowBase} text-foreground`}
              >
                Ends
                <span className="flex items-center gap-1.5 text-[15px] font-extrabold text-primary">
                  {endDate ? formatEndDateLabel(endDate) : 'Never'}
                  <ChevronUp
                    className={`h-4 w-4 stroke-[3] transition-transform ${
                      endsExpanded ? '' : 'rotate-180'
                    }`}
                  />
                </span>
              </button>
              {endsExpanded && (
                <>
                  <div className="mx-4 border-t border-border/60" />
                  <button
                    type="button"
                    onClick={() => setEndDate(null)}
                    className={`${rowBase} text-foreground hover:bg-primary/5`}
                  >
                    Never
                    {!endDate && (
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground">
                        <Check className="h-4 w-4 stroke-[3]" />
                      </span>
                    )}
                  </button>
                  <div className="mx-4 border-t border-border/60" />
                  <button
                    type="button"
                    onClick={() => setShowCalendar(true)}
                    className={`${rowBase} text-foreground hover:bg-primary/5`}
                  >
                    On a date
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      {endDate && (
                        <span className="text-[15px] font-extrabold text-primary">
                          {formatEndDateLabel(endDate)}
                        </span>
                      )}
                      <ChevronRight className="h-4 w-4 stroke-[3]" />
                    </span>
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={commitAndClose}
              className={`mt-4 ${PRIMARY_BUTTON}`}
            >
              Done
            </button>
          </div>
        )}
      </BaseSheet>

      <EndDateCalendarSheet
        open={open && showCalendar}
        value={endDate}
        minDateKey={anchorYmd}
        onSelect={(d) => {
          setEndDate(d);
          setShowCalendar(false);
        }}
        onClose={() => setShowCalendar(false)}
        zIndex={zIndex + 100}
      />
    </>
  );
}
