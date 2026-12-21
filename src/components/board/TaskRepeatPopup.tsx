'use client';

import React, { useState } from 'react';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { RepeatView } from '@/components/ui/quick-add/RepeatView';
import { EndDateCalendarSheet } from '@/components/ui/quick-add/EndDateCalendarSheet';
import { CustomRepeatSheet } from '@/components/ui/quick-add/CustomRepeatSheet';
import {
  parseYmdLocal,
  type RepeatMode,
  type RepeatRule,
} from '@/components/ui/quick-add/utils';
import { PRIMARY_BUTTON } from '@/components/ui/quick-add/kit';
import { todayYmd } from '@/components/board/helpers';
import { useUIStore } from '@/lib/uiStore';
import { weekOrder } from '@/lib/weekStart';

interface TaskRepeatPopupProps {
  open: boolean;
  onClose: () => void;
  currentMode: RepeatMode;
  mixed?: boolean;
  repeatDayLabel: string;
  /** Label for the monthly option, e.g. "Every month on the 11th". */
  monthlyLabel: string;
  /** Current repeat end date (YYYY-MM-DD) or null/undefined for "never". */
  currentEndDate?: string | null;
  /** Current custom rule (when currentMode === 'custom'). */
  currentRule?: RepeatRule | null;
  /** Date the task sits on — seeds custom defaults & monthly anchor. */
  anchorYmd: string;
  /** Overrides the subtitle — used to name how many tasks a bulk edit hits. */
  description?: string;
  /** Overrides the commit button label (e.g. "Apply to 4 tasks"). */
  doneLabel?: string;
  onChange: (
    mode: RepeatMode,
    endDate: string | null,
    rule: RepeatRule | null,
  ) => void;
}

export function TaskRepeatPopup({
  open,
  onClose,
  currentMode,
  mixed = false,
  repeatDayLabel,
  monthlyLabel,
  currentEndDate,
  currentRule,
  anchorYmd,
  description = '',
  doneLabel = 'Done',
  onChange,
}: TaskRepeatPopupProps) {
  const weekStartsOn = useUIStore(s => s.weekStartsOn);
  // Stage the mode + end date + rule locally; commit on "Done".
  const [mode, setMode] = useState<RepeatMode>(currentMode);
  const [needsChoice, setNeedsChoice] = useState(mixed);
  const [endDate, setEndDate] = useState<string | null>(currentEndDate ?? null);
  const [rule, setRule] = useState<RepeatRule | null>(currentRule ?? null);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showCustom, setShowCustom] = useState(false);

  // Reset before painting the first frame of a new edit. Leave the old draft
  // visible during the sheet's exit animation.
  const source = open ? JSON.stringify([anchorYmd, mixed, currentMode, currentEndDate, currentRule]) : '';
  const [editing, setEditing] = useState(source);
  if (editing !== source) {
    setEditing(source);
    if (open) {
      setMode(currentMode);
      setNeedsChoice(mixed);
      setEndDate(currentEndDate ?? null);
      setRule(currentRule ?? null);
      setShowCalendar(false);
      setShowCustom(false);
    }
  }

  const setRepeatMode = (next: RepeatMode) => {
    setNeedsChoice(false);
    setRule(null);
    setMode(next);
    if (next === 'none') setEndDate(null);
  };

  const commit = () => {
    if (mode === 'none') onChange('none', null, null);
    else if (mode === 'custom') onChange('custom', endDate, rule);
    else onChange(mode, endDate, null);
    onClose();
  };

  return (
    <>
      <BaseSheet
        open={open}
        onOpenChange={(v) => !v && onClose()}
        zIndex={1500}
        className="sm:max-w-[400px] max-h-[90dvh]"
      >
        {({ bindScroll }) => (
          <div className="flex min-h-0 flex-1 flex-col">
            <div
              ref={bindScroll}
              className="min-h-0 flex-1 overflow-y-auto overscroll-none px-5 pt-2 sm:pt-5"
            >
              <h3 className="flex h-8 items-center justify-center text-[17px] font-black tracking-tight text-foreground">
                Repeat
              </h3>
              <p className="mb-4 min-h-0 text-center text-[13px] font-bold text-muted-foreground">
                {description}
              </p>

              <RepeatView
                weekOrder={weekOrder(weekStartsOn)}
                currentMode={mode}
                mixed={needsChoice}
                setRepeatMode={setRepeatMode}
                repeatDayLabel={repeatDayLabel}
                monthlyLabel={monthlyLabel}
                endDate={endDate}
                onPickEndDate={() => setShowCalendar(true)}
                onClearEndDate={() => setEndDate(null)}
                customRule={rule}
                onOpenCustom={() => setShowCustom(true)}
                onCustomRule={(next) => {
                  setNeedsChoice(false);
                  setRule(next);
                  setMode('custom');
                }}
                anchorDow={parseYmdLocal(anchorYmd).getDay()}
              />
            </div>

            <div className="shrink-0 px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-4">
              <button type="button" disabled={needsChoice} onClick={commit} className={PRIMARY_BUTTON}>
                {doneLabel}
              </button>
            </div>
          </div>
        )}
      </BaseSheet>

      <EndDateCalendarSheet
        open={open && showCalendar}
        value={endDate}
        minDateKey={todayYmd()}
        onSelect={(dateKey) => {
          setEndDate(dateKey);
          setShowCalendar(false);
        }}
        onClose={() => setShowCalendar(false)}
        zIndex={1700}
      />

      <CustomRepeatSheet
        open={open && showCustom}
        onClose={() => setShowCustom(false)}
        initialRule={rule}
        initialEndDate={endDate}
        anchorYmd={anchorYmd}
        onSave={(r, end) => {
          setNeedsChoice(false);
          setRule(r);
          setEndDate(end);
          setMode('custom');
        }}
        zIndex={1600}
      />
    </>
  );
}
