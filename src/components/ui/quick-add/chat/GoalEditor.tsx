'use client';

import { reminderKey, reminderKeys, reminderLabels } from '@/lib/chatReminder';
import { useLayoutEffect, useRef, useState } from 'react';
import {
  Bell,
  CalendarDays,
  ChevronLeft,
  Clock3,
  Repeat as RepeatIcon,
  Tag,
  X,
} from 'lucide-react';
import type { DisplayDay } from '@/components/board/helpers';
import { hapticSelect, hapticTick } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import {
  FIELD_TILE,
  PRIMARY_BUTTON,
  SHEET_TITLE,
  Squircle,
  TagPillContent,
  tagPillProps,
} from '../kit';
import { DateView, WhenRow } from '../PickerSheet';
import { RepeatView } from '../RepeatView';
import { TimeDial, timeDraftFrom } from '../NotifyView';
import { useCalendarMonth } from '../useCalendarMonth';
import { pad, parseYmdLocal, ymdLocal, type RepeatMode } from '../utils';
import type { SavedTag } from '../types';
import {
  daily,
  deviceWeekend,
  repeatText,
  weekdays,
  workdays,
  type Goal,
} from './conversation';
import { reduceMotion } from './useChatSheet';
import s from './chat.module.css';

export type EditorView = 'date' | 'repeat' | 'time' | 'tag' | null;

const WORKDAYS = [1, 2, 3, 4, 5];
const WEEKEND = [0, 6];
const TODAY = 0 as DisplayDay;
const TOMORROW = 1 as DisplayDay;
const noop = () => {};
const DRAWER = 'cubic-bezier(.32,.72,0,1)';

const ROUND_BUTTON =
  'absolute grid h-9 w-9 place-items-center rounded-full bg-muted/60 text-foreground/70 outline-none transition-[background-color,transform] duration-150 ease-out before:absolute before:-inset-1 active:scale-90 focus-visible:ring-2 focus-visible:ring-primary/50 [@media(hover:hover)]:hover:bg-muted';

const sameDays = (a: number[], b: number[]) =>
  a.length === b.length && b.every((d) => a.includes(d));

export function dateLabel(date: string) {
  const now = new Date();
  if (date === ymdLocal(now)) return 'Today';
  now.setDate(now.getDate() + 1);
  if (date === ymdLocal(now)) return 'Tomorrow';
  return parseYmdLocal(date).toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function repeatMode(days: number[]): RepeatMode {
  if (!days.length) return 'none';
  if (days.length === 7) return 'daily';
  if (sameDays(days, WORKDAYS)) return 'weekdays';
  if (sameDays(days, WEEKEND)) return 'weekend';
  return 'custom';
}

function repeatLabel(days: number[]) {
  if (!days.length) return 'Never';
  if (days.length === 7) return 'Every day';
  const weekend = deviceWeekend();
  if (sameDays(days, workdays(weekend))) return 'Weekdays';
  if (sameDays(days, weekend)) return 'Weekends';
  return days.map((d) => weekdays[d].slice(0, 3)).join(' · ');
}

function Bar({
  title,
  back,
  close,
}: {
  title: string;
  back?: () => void;
  close?: (instant: boolean) => void;
}) {
  return (
    <div className="relative mb-4 flex h-9 items-center justify-center">
      {back && (
        <button
          type="button"
          aria-label="Back"
          onClick={back}
          className={cn(ROUND_BUTTON, 'left-0')}
        >
          <ChevronLeft className="h-[18px] w-[18px]" strokeWidth={3} />
        </button>
      )}
      <h2 className={SHEET_TITLE}>{title}</h2>
      {close && (
        <button
          type="button"
          aria-label="Close"
          onClick={(e) => close(!e.detail)}
          className={cn(ROUND_BUTTON, 'right-0')}
        >
          <X className="h-4 w-4" strokeWidth={3} />
        </button>
      )}
    </div>
  );
}

function DatePane({
  date,
  weekStart,
  pick,
}: {
  date: string;
  weekStart: number;
  pick: (date: string) => void;
}) {
  const calendar = useCalendarMonth(parseYmdLocal(date));
  const today = new Date();
  const todayKey = ymdLocal(today);
  today.setDate(today.getDate() + 1);
  const tomorrowKey = ymdLocal(today);
  return (
    <DateView
      isLater={false}
      selectedDay={TODAY}
      todayIndex={TODAY}
      tomorrowIndex={TOMORROW}
      todayKey={todayKey}
      tomorrowKey={tomorrowKey}
      selectedDateKey={date}
      selectSingleDay={(day) => pick(day === TODAY ? todayKey : tomorrowKey)}
      selectCalendarDate={(picked) => pick(ymdLocal(picked))}
      weekStart={weekStart}
      calendarMonthLabel={calendar.calendarMonthLabel}
      calendarCells={calendar.calendarCells}
      shiftCalendarMonth={calendar.shiftCalendarMonth}
    />
  );
}

function TimePane({
  goal,
  save,
  remove,
}: {
  goal: Goal;
  save: (time: string, reminder: Goal['reminder']) => void;
  remove: () => void;
}) {
  const [draft, setDraft] = useState(() => timeDraftFrom(goal.time));
  const [remind, setRemind] = useState(goal.time ? !!goal.reminder : true);
  const [offset, setOffset] = useState(reminderKey(goal.reminder) ?? 'at_time');
  const time = pad(draft.hour) + ':' + pad(draft.minute);
  const Icon = remind ? Bell : Clock3;
  return (
    <>
      <TimeDial value={draft} onChange={setDraft} />
      <button
        type="button"
        role="switch"
        aria-checked={remind}
        onClick={() => {
          hapticTick();
          setRemind(!remind);
        }}
        className="mb-4 flex h-14 w-full items-center gap-3 rounded-2xl bg-muted/50 pl-2.5 pr-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        <Squircle tint="amber" size="lg">
          <Bell className="h-[18px] w-[18px]" strokeWidth={2.5} />
        </Squircle>
        <span className="min-w-0 flex-1 text-[15px] font-extrabold text-foreground">
          Remind me
        </span>
        <span
          className={cn(
            'inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ease-out',
            remind ? 'bg-[#447d3f]' : 'bg-foreground/15',
          )}
        >
          <span
            className={cn(
              'h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
              remind ? 'translate-x-5' : 'translate-x-0',
            )}
          />
        </span>
      </button>
      {remind && (
        <label className="mb-4 flex items-center justify-between gap-2 px-2 text-sm font-bold">
          Alert
          <select
            className="rounded-xl bg-muted px-3 py-2 text-foreground"
            value={offset}
            onChange={(e) => {
              const value = reminderKeys.find((key) => key === e.target.value);
              if (value) setOffset(value);
            }}
          >
            {reminderKeys.map((key) => (
              <option key={key} value={key}>{reminderLabels[key]}</option>
            ))}
          </select>
        </label>
      )}
      <button
        type="button"
        onClick={() => save(time, remind && offset)}
        className={PRIMARY_BUTTON}
      >
        <Icon className="h-[18px] w-[18px]" strokeWidth={3} />
        <span>
          {remind && offset === 'at_time' ? 'Remind me at ' : 'Set time to '}
          <span className="tabular-nums">{time}</span>
        </span>
      </button>
      {goal.time && (
        <button
          type="button"
          onClick={remove}
          className="mt-2 h-10 w-full rounded-xl text-[13.5px] font-bold text-rose-500 transition-colors [@media(hover:hover)]:hover:bg-rose-500/10"
        >
          Remove time
        </button>
      )}
    </>
  );
}

export function GoalEditor({
  goal,
  tags,
  weekOrder = daily,
  view,
  setView,
  save,
  close,
}: {
  goal: Goal;
  tags: SavedTag[];
  weekOrder?: ReadonlyArray<number>;
  view: EditorView;
  setView: (view: EditorView) => void;
  save: (goal: Goal) => void;
  close: (instant?: boolean) => void;
}) {
  const [draft, setDraft] = useState(goal);
  const panel = useRef<HTMLFormElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const fromHeight = useRef<number | null>(null);
  const shown = useRef<EditorView | undefined>(undefined);
  const usable = tags.filter((tag) => !tag.disabled);
  const tag = usable.find((item) => item.id === draft.tagId);
  const repeats = draft.days.length > 0 || !!draft.every;
  const mode = draft.every ? 'custom' : repeatMode(draft.days);
  const dateTitle = repeats ? 'Starts' : 'Date';

  function go(next: EditorView) {
    fromHeight.current = panel.current?.offsetHeight ?? null;
    setView(next);
  }
  function open(next: EditorView) {
    hapticSelect();
    go(next);
  }
  const back = () => go(null);

  useLayoutEffect(() => {
    const el = panel.current;
    const host = el?.parentElement;
    const from = fromHeight.current;
    const last = shown.current;
    fromHeight.current = null;
    shown.current = view;
    if (!el || !host || last === view) return;
    if (!el.contains(document.activeElement)) el.focus({ preventScroll: true });
    if (
      !el.animate ||
      reduceMotion() ||
      el.closest('dialog')?.dataset.keyboard === 'true'
    )
      return;
    if (last === undefined) {
      host.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 160,
        easing: 'ease-out',
      });
      el.animate(
        [{ transform: 'translateY(40px)' }, { transform: 'translateY(0)' }],
        { duration: 260, easing: DRAWER },
      );
      return;
    }
    content.current?.animate(
      [
        { opacity: 0, transform: 'translateX(' + (view ? 14 : -14) + 'px)' },
        { opacity: 1, transform: 'translateX(0)' },
      ],
      { duration: 200, easing: 'cubic-bezier(.23,1,.32,1)' },
    );
    const to = el.offsetHeight;
    if (from === null || from === to) return;
    el.animate(
      [
        { height: from + 'px', overflow: 'hidden' },
        { height: to + 'px', overflow: 'hidden' },
      ],
      { duration: 260, easing: DRAWER },
    );
  }, [view]);

  return (
    <form
      ref={panel}
      tabIndex={-1}
      className={s.editor}
      onSubmit={(e) => {
        e.preventDefault();
        const title = draft.title.trim();
        if (view || !title) return;
        const next = { ...draft, title };
        const changed =
          next.title !== goal.title ||
          next.date !== goal.date ||
          next.time !== goal.time ||
          reminderKey(next.reminder) !== reminderKey(goal.reminder) ||
          next.tagId !== goal.tagId ||
          next.every?.freq !== goal.every?.freq ||
          next.every?.interval !== goal.every?.interval ||
          !sameDays(next.days, goal.days);
        if (changed) save(next);
        else close();
      }}
    >
      <div
        ref={content}
        key={view ?? 'main'}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4"
      >
        {view === null && (
          <>
            <Bar title="Edit goal" close={close} />
            <label
              className={cn(
                FIELD_TILE,
                'mb-3 flex min-h-14 cursor-text items-center gap-3 pl-2.5 pr-3.5',
              )}
            >
              <span
                aria-hidden
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-[20px] leading-none"
              >
                {draft.emoji}
              </span>
              <input
                aria-label="Goal"
                maxLength={100}
                dir="auto"
                required
                enterKeyHint="done"
                placeholder="Name your goal"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="min-w-0 flex-1 bg-transparent py-3 text-[17px] font-bold text-foreground caret-primary outline-none placeholder:font-semibold placeholder:text-muted-foreground/70"
              />
            </label>
            {draft.notes && (
              <p className="mb-3 whitespace-pre-wrap break-words px-2 text-sm text-muted-foreground" dir="auto">
                {draft.notes}
              </p>
            )}
            <div className="mb-4 overflow-hidden rounded-2xl bg-muted/50">
              <WhenRow
                tint="sky"
                icon={
                  <CalendarDays className="h-[18px] w-[18px]" strokeWidth={2.5} />
                }
                label={dateTitle}
                value={dateLabel(draft.date)}
                set={draft.date !== ymdLocal(new Date())}
                onClick={() => open('date')}
              />
              <div className="mx-3.5 border-t border-border/60" />
              <WhenRow
                tint="green"
                icon={
                  <RepeatIcon className="h-[18px] w-[18px]" strokeWidth={2.5} />
                }
                label="Repeat"
                value={draft.every ? repeatText(draft) : repeatLabel(draft.days)}
                set={repeats}
                onClick={() => open('repeat')}
              />
              <div className="mx-3.5 border-t border-border/60" />
              <WhenRow
                tint="amber"
                icon={<Bell className="h-[18px] w-[18px]" strokeWidth={2.5} />}
                label="Time"
                value={
                  draft.time ? (
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      {draft.reminder && (
                        <Bell className="h-3.5 w-3.5" strokeWidth={3} />
                      )}
                      {draft.time}
                      {draft.reminder && reminderKey(draft.reminder) !== 'at_time' && (
                        <> · {reminderLabels[reminderKey(draft.reminder)!]}</>
                      )}
                    </span>
                  ) : (
                    'None'
                  )
                }
                set={!!draft.time}
                onClick={() => open('time')}
              />
              {usable.length > 0 && (
                <>
                  <div className="mx-3.5 border-t border-border/60" />
                  <WhenRow
                    tint="violet"
                    icon={
                      <Tag className="h-[18px] w-[18px]" strokeWidth={2.5} />
                    }
                    label="Tag"
                    value={tag?.name ?? 'None'}
                    set={!!tag}
                    onClick={() => open('tag')}
                  />
                </>
              )}
            </div>
            <button
              type="submit"
              disabled={!draft.title.trim()}
              className={PRIMARY_BUTTON}
            >
              Save
            </button>
          </>
        )}

        {view === 'date' && (
          <>
            <Bar title={dateTitle} back={back} />
            <DatePane
              date={draft.date}
              weekStart={weekOrder[0] ?? 0}
              pick={(date) => {
                setDraft({ ...draft, date });
                back();
              }}
            />
          </>
        )}

        {view === 'repeat' && (
          <>
            <Bar title="Repeat" back={back} />
            <RepeatView
              weeklyOnly
              currentMode={mode}
              setRepeatMode={(next) =>
                setDraft({
                  ...draft,
                  every: undefined,
                  days:
                    next === 'daily'
                      ? daily
                      : next === 'weekdays'
                        ? workdays(deviceWeekend())
                        : next === 'weekend'
                          ? deviceWeekend().slice().sort((a, b) => a - b)
                          : [],
                })
              }
              customRule={
                draft.every
                  ? { ...draft.every, byWeekday: draft.days }
                  : mode === 'custom'
                    ? { freq: 'weekly', interval: 1, byWeekday: draft.days }
                    : null
              }
              onCustomRule={(rule) =>
                setDraft({
                  ...draft,
                  every: undefined,
                  days: rule.byWeekday ?? [],
                })
              }
              anchorDow={-1}
              weekOrder={weekOrder}
              repeatDayLabel=""
              monthlyLabel=""
              endDate={null}
              onPickEndDate={noop}
              onClearEndDate={noop}
              onOpenCustom={noop}
            />
            <button type="button" onClick={back} className={PRIMARY_BUTTON}>
              Done
            </button>
          </>
        )}

        {view === 'time' && (
          <>
            <Bar title="Time" back={back} />
            <TimePane
              goal={draft}
              save={(time, reminder) => {
                setDraft({ ...draft, time, reminder });
                back();
              }}
              remove={() => {
                setDraft({ ...draft, time: '', reminder: false });
                back();
              }}
            />
          </>
        )}

        {view === 'tag' && (
          <>
            <Bar title="Tag" back={back} />
            <div className="flex flex-wrap gap-2 pb-1">
              {usable.map((item) => {
                const selected = item.id === draft.tagId;
                const pill = tagPillProps({ color: item.color, selected });
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      hapticTick();
                      setDraft({
                        ...draft,
                        tagId: selected ? undefined : item.id,
                        tag: selected ? '' : item.name,
                      });
                      back();
                    }}
                    className={pill.className}
                    style={pill.style}
                  >
                    <TagPillContent
                      name={item.name}
                      color={item.color}
                      selected={selected}
                    />
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </form>
  );
}
