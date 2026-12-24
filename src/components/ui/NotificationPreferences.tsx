'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, Play } from 'lucide-react';
import { paces, switches, type PublicPreferences } from '@/lib/notifications/preferences';
import type { Pace } from '@/lib/notifications/policy';
import { cn } from '@/lib/utils';
import { Icon } from './Icon';
import { TrainMarker } from './PondMeter';
import { MenuRow, MenuSection, SettingsIcon } from './SettingsControls';
import { HOME_CARD_SURFACE } from './taskSurfaces';
import Fly from './fly';
import { PondSticker } from './friends/PondSticker';

type Preferences = PublicPreferences;
type Preference = keyof Preferences;
type SaveStatus = 'saving' | 'failed';
const url = '/api/notifications/preferences';
const time = (minutes: number) => new Intl.DateTimeFormat(undefined, {
  hour: 'numeric', minute: '2-digit',
}).format(new Date(2026, 0, 1, 0, minutes));

function SelectRow({ icon, label, value, children, onChange, saving }: {
  icon: ReactNode;
  label: string;
  value: number | string;
  children: ReactNode;
  onChange: (value: string) => void;
  saving: boolean;
}) {
  return (
    <label className="flex min-h-[60px] cursor-pointer items-center gap-3 px-4 py-2 text-[15px] font-bold leading-tight narrow:gap-2 narrow:px-3">
      <span aria-hidden className="flex size-9 shrink-0 items-center justify-center [&>svg]:shrink-0">{icon}</span>
      <span className="min-w-0 flex-1">{label}</span>
      <span className="relative shrink-0">
        <select
          value={value}
          disabled={saving}
          onChange={event => onChange(event.target.value)}
          className="min-h-11 min-w-[112px] cursor-pointer appearance-none rounded-xl bg-primary/10 pl-2.5 pr-7 text-center text-[13px] font-bold tabular-nums text-[#386c34] transition-colors hover:bg-primary/15 focus-visible:outline-primary disabled:opacity-70 dark:text-primary [&>option]:bg-card [&>option]:text-foreground"
        >
          {children}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-2 top-1/2 size-4 -translate-y-1/2 text-primary" strokeWidth={2.75} />
      </span>
    </label>
  );
}

export function NotificationPreferences({ frogName }: { frogName: string }) {
  const [prefs, setPrefs] = useState<Preferences>();
  const [attempt, setAttempt] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [status, setStatus] = useState<Partial<Record<Preference, SaveStatus>>>({});

  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error();
      setPrefs(await response.json());
    }).catch(() => { if (!controller.signal.aborted) setLoadFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  if (!prefs) {
    if (loadFailed) {
      return (
        <div className={cn(HOME_CARD_SURFACE, 'flex items-center justify-between gap-2 p-4 text-sm font-semibold')}>
          <p role="alert">Couldn’t load your preferences.</p>
          <button
            type="button"
            onClick={() => { setLoadFailed(false); setAttempt(n => n + 1); }}
            className="min-h-11 shrink-0 rounded-xl bg-primary/10 px-3 font-bold text-[#386c34] hover:bg-primary/15 focus-visible:outline-primary dark:text-primary"
          >
            Try again
          </button>
        </div>
      );
    }
    return (
      <div role="status" aria-busy="true" className="space-y-2">
        <span className="sr-only">Loading preferences…</span>
        <div className="skeleton h-6 w-44 rounded-lg" />
        <div className={cn(HOME_CARD_SURFACE, 'divide-y divide-border/60')}>
          {[1, 2, 3, 4].map(row => (
            <div key={row} className="flex h-[58px] items-center justify-between px-4">
              <div className="skeleton h-4 w-1/2 rounded-lg" />
              <div className="skeleton h-7 w-12 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  async function save<K extends Preference>(key: K, value: Preferences[K]) {
    if (!prefs || status[key] === 'saving') return;
    const previous = prefs[key];
    setStatus(current => ({ ...current, [key]: 'saving' }));
    setPrefs(current => current && { ...current, [key]: value });
    try {
      const response = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value }),
      });
      if (!response.ok) throw new Error();
      const saved: Preferences = await response.json();
      // Each response includes all fields. Keep changes to other rows made in flight.
      setPrefs(current => current && { ...current, [key]: saved[key] });
      setStatus(current => ({ ...current, [key]: undefined }));
    } catch {
      setPrefs(current => current && { ...current, [key]: previous });
      setStatus(current => ({ ...current, [key]: 'failed' }));
    }
  }

  const error = (key: Preference) => status[key] === 'failed' && (
    <p role="alert" className="px-4 pb-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
      Couldn’t save this change. Try again.
    </p>
  );

  const toggle = (key: keyof typeof switches, icon: ReactNode) => (
    <div>
      <MenuRow
        icon={icon}
        label={switches[key]}
        checked={prefs[key]}
        busy={status[key] === 'saving'}
        onClick={() => void save(key, !prefs[key])}
      />
      {error(key)}
    </div>
  );

  const chatty = prefs.pace === 'daily' || prefs.pace === 'weekly';
  const lastReminder = prefs.quietFrom * 60 - 30;
  return (
    <>
      <MenuSection title={`Notes from ${frogName}`} hint={paces[prefs.pace].hint}>
        <div>
          <SelectRow
            icon={<SettingsIcon name="bell" />}
            label="How often"
            value={prefs.pace}
            onChange={pace => void save('pace', pace as Pace)}
            saving={status.pace === 'saving'}
          >
            {(Object.keys(paces) as Pace[]).map(pace => <option key={pace} value={pace}>{paces[pace].label}</option>)}
          </SelectRow>
          {error('pace')}
        </div>
        {chatty && toggle('dailyHello', <Icon name="chat" className="size-10" />)}
        {prefs.pace !== 'off' && toggle('streaks', <SettingsIcon name="streak" />)}
        {chatty && toggle('trainStories', <TrainMarker />)}
        {prefs.pace !== 'off' && toggle('giftsWaiting', <Icon name="closetGifts" className="size-10" />)}
        {prefs.pace !== 'off' && toggle('weeklyRecap', <Play aria-hidden className="size-6 fill-current text-primary" />)}
        {chatty && toggle('savedDeals', <Icon name="store" className="size-10" />)}
      </MenuSection>

      <MenuSection title="Reminders">
        <div>
          <SelectRow
            icon={<SettingsIcon name="moon" />}
            label="Quiet from"
            value={prefs.quietFrom}
            onChange={hour => void save('quietFrom', Number(hour))}
            saving={status.quietFrom === 'saving'}
          >
            {[19, 20, 21].map(hour => <option key={hour} value={hour}>{time(hour * 60)}</option>)}
          </SelectRow>
          {error('quietFrom')}
        </div>
        <div>
          <SelectRow
            icon={<Icon name="clock" className="size-10" />}
            label="Evening reminders"
            value={Math.min(prefs.eveningMinutes ?? -1, lastReminder)}
            onChange={minutes => void save('eveningMinutes', minutes === '-1' ? null : Number(minutes))}
            saving={status.eveningMinutes === 'saving'}
          >
            <option value={-1}>Automatic</option>
            {Array.from({ length: (prefs.quietFrom - 17) * 2 }, (_, i) => 1020 + i * 30).map(min =>
              <option key={min} value={min}>{time(min)}</option>)}
          </SelectRow>
          {error('eveningMinutes')}
        </div>
        {toggle('taskPreviews', <SettingsIcon name="eye" />)}
        <p className="px-4 py-3 text-[12.5px] font-semibold leading-snug text-muted-foreground">
          Quiet hours end at {time(540)}, or earlier if that’s when you usually start. Alarms and timers keep their own times.
        </p>
      </MenuSection>

      <MenuSection title="Friends and games">
        {toggle('buddyUpdates', <Icon name="buddyUp" className="size-10" />)}
        {toggle('friendGifts', <PondSticker id="hug" size={36} />)}
        {toggle('socialInvites', <Icon name="community" className="size-10" />)}
        {toggle('flyCatch', <Fly size={34} interactive={false} alwaysPlay className="dark:rounded-full dark:bg-[#cfe9bd]" />)}
      </MenuSection>
    </>
  );
}
