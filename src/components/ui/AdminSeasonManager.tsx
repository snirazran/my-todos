'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, CheckCircle2, ChevronDown, Loader2 } from 'lucide-react';
import { AdminCard, inputClass, Notice, PondButton, SaveBar } from '@/components/admin/kit';
import {
  coverOf,
  countdown,
  dateRange,
  missingParts,
  planOf,
  previewSeason,
  samePlan,
  seasonItemIds,
  seasonStatus,
  withPlan,
  type AdminSeason,
  type AdminTemplate,
  type CalendarPayload,
  type PlusPlan,
  type RewardCatalog,
  type SeasonFocus,
  type SizeKey,
} from '@/components/admin/seasons/season';
import { SeasonItems } from '@/components/admin/seasons/SeasonItems';
import { ladderOutdated, SeasonLadder } from '@/components/admin/seasons/SeasonLadder';
import { SeasonMonths } from '@/components/admin/seasons/SeasonMonths';
import { PictureDrop, PictureFit, PicturePerScreen, SeasonColors } from '@/components/admin/seasons/SeasonPicture';
import { SeasonPreview } from '@/components/admin/seasons/SeasonPreview';
import { SeasonRules } from '@/components/admin/seasons/SeasonRules';
import { shrinkPicture } from '@/components/admin/seasons/shrinkPicture';
import type { QuestRewardCatalogItem } from '@/components/ui/QuestCards';
import {
  SEASON_PLAN_AHEAD_MONTHS,
  seasonMonthKey,
  seasonMonthLabel,
  seasonMonthWindow,
  shiftSeasonMonth,
} from '@/lib/quests/seasonCalendar';
import { SEASON_MIN_ITEMS, seasonPlusItemIds } from '@/lib/quests/seasonLadder';
import { paletteFromHex } from '@/lib/seasonSeeds';
import { cn } from '@/lib/utils';

const API = '/api/admin/quests/seasons';
const COLOR_SAVE_MS = 500;
const LONG_NAME = 18;

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'include', ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'That did not work. Try again');
  return data as T;
}

const monthName = (monthKey: string) => seasonMonthLabel(monthKey).split(' ')[0];

function Fold({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="rounded-[24px] border border-border/70 bg-card">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 rounded-[24px] px-5 py-4 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-black text-foreground">{title}</span>
          <span className="block text-[13px] font-medium text-muted-foreground">{note}</span>
        </span>
        <ChevronDown className={cn('size-5 shrink-0 text-muted-foreground transition', open && 'rotate-180')} />
      </button>
      {open && <div className="px-5 pb-5">{children}</div>}
    </section>
  );
}

export function AdminSeasonManager({ rewardItems, rewardCatalog }: {
  rewardItems: QuestRewardCatalogItem[];
  rewardCatalog: RewardCatalog;
}) {
  const [data, setData] = useState<CalendarPayload | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [uploads, setUploads] = useState<Record<string, true>>({});
  const [localArt, setLocalArt] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [focusDraft, setFocusDraft] = useState<SeasonFocus | null>(null);
  const [seedDraft, setSeedDraft] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, PlusPlan[]>>({});
  const sent = useRef(0);
  const applied = useRef(0);
  const colorTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);

  const load = async (init?: RequestInit) => {
    sent.current += 1;
    const turn = sent.current;
    const next = await request<CalendarPayload>(API, init);
    if (turn > applied.current) {
      applied.current = turn;
      setData(next);
    }
    return next;
  };
  const post = (body: Record<string, unknown>) =>
    load({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  const fail = (error: unknown) =>
    setResult({ type: 'error', message: error instanceof Error ? error.message : 'That did not work. Try again' });
  const run = async (key: string, action: () => Promise<unknown>, success?: string) => {
    setBusy(key);
    setResult(null);
    try {
      await action();
      if (success) setResult({ type: 'success', message: success });
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  };

  useEffect(() => {
    load().catch((error) => {
      fail(error);
      setFailed(true);
    });
    return () => {
      if (colorTimer.current) clearTimeout(colorTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasDrafts = Object.keys(drafts).length > 0;
  useEffect(() => {
    if (!hasDrafts) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasDrafts]);

  const now = data ? new Date(data.now).getTime() : 0;
  const currentKey = seasonMonthKey(new Date(now));
  const months = useMemo(
    () => Array.from({ length: SEASON_PLAN_AHEAD_MONTHS + 1 }, (_, index) => shiftSeasonMonth(currentKey, index)),
    [currentKey],
  );
  const findSeason = (list: AdminSeason[], monthKey: string) => {
    const monthly = list.find((season) => season.monthKey === monthKey);
    if (monthly) return monthly;
    const { startsAt, endsAt } = seasonMonthWindow(monthKey);
    return list.find(
      (season) =>
        !season.monthKey &&
        season.isActive &&
        new Date(season.startsAt) < endsAt &&
        new Date(season.endsAt) > startsAt,
    );
  };
  const seasons = data?.seasons ?? [];
  const seasonFor = (monthKey: string) => findSeason(seasons, monthKey);
  const needsWork = (monthKey: string) => {
    const season = seasonFor(monthKey);
    return !(season && localArt[season.id]) && missingParts(season).length > 0;
  };

  const firstKey = data ? (months.find(needsWork) ?? months[1]) : null;
  useEffect(() => {
    if (firstKey && !selectedKey) setSelectedKey(firstKey);
  }, [firstKey, selectedKey]);

  const activeKey = selectedKey ?? firstKey ?? '';
  const selected = activeKey ? seasonFor(activeKey) : undefined;
  const id = selected?.id;

  useEffect(() => setName(selected?.name ?? ''), [id, selected?.name]);
  useEffect(() => setFocusDraft(null), [id, selected?.focus]);
  useEffect(() => setSeedDraft(null), [id, selected?.paletteSeed, selected?.palette]);

  const recentUse = useMemo(() => {
    const used = new Map<string, string>();
    for (const season of data?.seasons ?? []) {
      if (season.id === id) continue;
      for (const itemId of seasonItemIds(season)) {
        if (!used.has(itemId)) used.set(itemId, season.monthKey ? monthName(season.monthKey) : season.name);
      }
    }
    return used;
  }, [data, id]);

  if (!data || !activeKey) {
    return failed ? (
      <Notice type="error">{result?.message ?? 'The seasons could not load.'} Refresh the page to try again.</Notice>
    ) : (
      <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading seasons
      </p>
    );
  }

  const plan = async (monthKey: string) => {
    const existing = seasonFor(monthKey);
    if (existing) return existing;
    const created = findSeason((await post({ action: 'plan', monthKey })).seasons, monthKey);
    if (!created) throw new Error('This month could not be started');
    return created;
  };

  const select = (monthKey: string) => {
    setSelectedKey(monthKey);
    setResult(null);
    if (!seasonFor(monthKey)) void run(`plan:${monthKey}`, () => plan(monthKey));
  };

  const uploadOne = async (monthKey: string, file: File, size: SizeKey | 'all' = 'all') => {
    const key = size === 'all' ? monthKey : `${monthKey}:${size}`;
    setUploads((list) => ({ ...list, [key]: true }));
    let season: AdminSeason | undefined;
    let preview = '';
    try {
      const picture = await shrinkPicture(file);
      season = await plan(monthKey);
      const seasonId = season.id;
      if (size === 'all') {
        preview = URL.createObjectURL(picture);
        setLocalArt((list) => ({ ...list, [seasonId]: preview }));
      }
      const form = new FormData();
      form.set('id', seasonId);
      form.set('size', size);
      form.set('file', picture);
      await request(`${API}/upload`, { method: 'POST', body: form });
      await load();
    } finally {
      if (season && preview) {
        const seasonId = season.id;
        setLocalArt(({ [seasonId]: _, ...rest }) => rest);
        URL.revokeObjectURL(preview);
      }
      setUploads(({ [key]: _, ...rest }) => rest);
    }
  };

  const dropPictures = async (monthKey: string, files: File[]) => {
    setResult(null);
    const empty = months.filter((key) => key > monthKey && needsWork(key) && !coverOf(seasonFor(key)?.images));
    const targets = [monthKey, ...empty].slice(0, files.length);
    setSelectedKey(monthKey);
    const outcomes = await Promise.allSettled(targets.map((key, index) => uploadOne(key, files[index])));
    const broken = outcomes.find((outcome) => outcome.status === 'rejected');
    if (broken) fail(broken.reason);
    else {
      const left = files.length - targets.length;
      setResult({
        type: 'success',
        message: `${targets.length > 1 ? 'Pictures' : 'The picture'} for ${targets.map(monthName).join(', ')} ${targets.length > 1 ? 'are' : 'is'} in.${left > 0 ? ` ${left} more had no empty month to go to.` : ''}`,
      });
    }
  };

  const removePicture = (size: SizeKey | 'all') =>
    run(`art:${size}`, async () => {
      await request(`${API}/upload`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, size }),
      });
      await load();
    });

  const saveName = () => {
    const next = name.trim();
    if (!selected) return;
    if (!next) setName(selected.name);
    else if (next !== selected.name) void run('name', () => post({ action: 'rename', id, name: next }));
  };

  const pickColor = (seed: string) => {
    setSeedDraft(seed);
    if (colorTimer.current) clearTimeout(colorTimer.current);
    colorTimer.current = setTimeout(() => void run('color', () => post({ action: 'setColor', id, seed })), COLOR_SAVE_MS);
  };

  const status = selected ? seasonStatus(selected, now) : null;
  const locked = status === 'ended';
  const live = status === 'live';
  const savedPlan = (season: AdminSeason) => planOf(season, data.itemMonths ?? {}, seasonStatus(season, now) === 'live');
  const steps = (selected && drafts[selected.id]) ?? [];
  const prizes = steps[steps.length - 1] ?? (selected && savedPlan(selected));
  const planned = selected && prizes && steps.length > 0 ? withPlan(selected, prizes) : selected;
  const setSteps = (season: AdminSeason, next: PlusPlan[]) => {
    setResult(null);
    setDrafts(({ [season.id]: _, ...rest }) => {
      const last = next[next.length - 1];
      return last && !samePlan(last, savedPlan(season)) ? { ...rest, [season.id]: next } : rest;
    });
  };
  const draftSeasons = seasons.filter((season) => drafts[season.id]);
  const saveDrafts = () =>
    run('items', async () => {
      const short = draftSeasons.find((season) => {
        const last = drafts[season.id][drafts[season.id].length - 1];
        return seasonPlusItemIds(last.tiers, season.tierCount).length < SEASON_MIN_ITEMS;
      });
      if (short) throw new Error(`Pick at least ${SEASON_MIN_ITEMS} items for ${short.name}`);
      for (const season of draftSeasons) {
        const last = drafts[season.id][drafts[season.id].length - 1];
        await post({ action: 'setPlus', id: season.id, ...last });
        setDrafts(({ [season.id]: _, ...rest }) => rest);
      }
    });
  const uploading = !!uploads[activeKey];
  const local = selected ? localArt[selected.id] : undefined;
  const images = selected && (local ? { mobile: local, tablet: local, web: local, webLarge: local } : selected.images);
  const cover = coverOf(images);
  const focus = local ? null : focusDraft ?? selected?.focus ?? null;
  const palette = local ? null : seedDraft ? paletteFromHex(seedDraft) : selected?.palette ?? null;
  const missing = selected ? missingParts(selected) : [];
  const ready = !!selected && !missing.length;
  const nextKey = months.find((key) => key > activeKey && needsWork(key)) ?? months.find((key) => key !== activeKey && needsWork(key));
  const pastSeasons = seasons.filter(
    (season) => seasonStatus(season, now) === 'ended' && !months.some((key) => seasonFor(key)?.id === season.id),
  );
  const pastDue = !!selected && live && !cover;

  return (
    <div className="space-y-6">
      <SeasonMonths
        months={months}
        seasonFor={seasonFor}
        activeKey={activeKey}
        now={now}
        loadingKeys={[...Object.keys(uploads), ...(busy?.startsWith('plan:') ? [busy.slice(5)] : [])]}
        localArt={localArt}
        onSelect={select}
        onDropPictures={(monthKey, files) => void dropPictures(monthKey, files)}
      />
      <p className="!mt-2 hidden text-[13px] font-medium text-muted-foreground lg:block">
        Drop a picture straight on a month. Drop several at once and they fill the empty months in order.
      </p>

      {result && <Notice type={result.type}>{result.message}</Notice>}

      {!selected ? (
        <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          {busy ? <><Loader2 className="size-4 animate-spin" /> Setting up {monthName(activeKey)}</> : 'Pick a month to work on.'}
        </p>
      ) : (
        <div ref={editorRef} className="grid scroll-mt-6 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
              <div>
                <h2 className="text-[24px] font-black leading-tight tracking-tight text-foreground">
                  {selected.monthKey ? seasonMonthLabel(selected.monthKey) : selected.name}
                </h2>
                <p className="text-[13.5px] font-medium text-muted-foreground">
                  {status && countdown(selected, status, now)}. {dateRange(selected)}
                </p>
              </div>
              {ready && (
                <span className="inline-flex items-center gap-1.5 text-[14px] font-black text-primary">
                  <CheckCircle2 className="size-5" /> Ready to go
                </span>
              )}
            </div>
            {pastDue && <Notice type="error">Players see this season now, and it has no picture yet. Until you add one, they get the pond scene.</Notice>}

            <AdminCard title="Picture" subtitle={cover ? 'The whole season takes its colours from it.' : undefined}>
              <PictureDrop
                key={selected.id}
                src={cover}
                uploading={uploading}
                locked={locked}
                onPick={(files) => void dropPictures(activeKey, files)}
                onRemove={() => void removePicture('all')}
              />
              {cover && (
                <div className="mt-6 space-y-6">
                  <PictureFit
                    src={cover}
                    phoneSrc={images?.mobile || cover}
                    focus={focus}
                    disabled={locked || uploading}
                    onChange={setFocusDraft}
                    onDone={(next) => void run('focus', () => post({ action: 'setFocus', id, focus: next }))}
                  />
                  <div>
                    <p className="mb-2.5 text-[12.5px] font-black text-muted-foreground">Colours from the picture</p>
                    <SeasonColors
                      src={images?.mobile || cover}
                      value={local ? null : seedDraft ?? selected.paletteSeed}
                      disabled={locked || uploading}
                      onPick={pickColor}
                    />
                  </div>
                </div>
              )}
              {!locked && (
                <div className="mt-4">
                  <PicturePerScreen
                    images={selected.images}
                    busySize={(['mobile', 'tablet', 'web', 'webLarge'] as const).find((size) => uploads[`${activeKey}:${size}`]) ?? null}
                    disabled={busy !== null || uploading}
                    onPick={(size, file) => {
                      setResult(null);
                      uploadOne(activeKey, file, size).catch(fail);
                    }}
                    onRemove={(size) => void removePicture(size)}
                  />
                </div>
              )}
            </AdminCard>

            <AdminCard title="Name">
              <div className="flex items-center gap-3">
                <input
                  value={name}
                  maxLength={60}
                  disabled={locked}
                  aria-label="Season name"
                  placeholder="Season name"
                  onChange={(event) => setName(event.target.value)}
                  onBlur={saveName}
                  onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
                  className={cn(inputClass, 'h-12 text-[17px] font-black lg:h-12')}
                />
                {busy === 'name' && <Loader2 className="size-5 shrink-0 animate-spin text-muted-foreground" />}
              </div>
              <p className="mt-2 text-[12.5px] font-medium text-muted-foreground">
                {name.trim().length > LONG_NAME
                  ? `Up to ${LONG_NAME} letters keep the big title. Longer names are shown smaller.`
                  : 'Saves by itself.'}
              </p>
            </AdminCard>

            <AdminCard title="Plus prizes">
              <SeasonItems
                key={selected.id}
                season={selected}
                plan={prizes!}
                edited={steps.length > 0}
                locked={locked}
                live={live}
                saving={busy === 'items'}
                template={data.template}
                itemMonths={data.itemMonths ?? {}}
                itemWindows={data.itemWindows ?? {}}
                currentMonth={currentKey}
                recentUse={recentUse}
                rewardItems={rewardItems}
                onChange={(next) => setSteps(selected, [...steps, next])}
                onUndo={steps.length > 0 ? () => setSteps(selected, steps.slice(0, -1)) : undefined}
              />
            </AdminCard>

            {ready && nextKey && (
              <PondButton
                className="w-full sm:w-auto"
                onClick={() => {
                  select(nextKey);
                  editorRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
                }}
              >
                Next: {monthName(nextKey)} <ArrowRight className="size-4" />
              </PondButton>
            )}

            <Fold
              key={selected.id}
              title="All prizes, tier by tier"
              note={!locked && ladderOutdated(planned!) ? 'This season uses an older prize recipe.' : `${selected.tierCount} tiers, free and Plus.`}
            >
              <SeasonLadder
                season={planned!}
                rewardCatalog={rewardCatalog}
                live={live}
                locked={locked}
                busy={busy}
                onRestamp={() => void run('restamp', () => post({ action: 'restamp', id }), 'The season now uses the latest prize recipe.')}
              />
            </Fold>
          </div>

          <div className="lg:sticky lg:top-6">
            <SeasonPreview
              season={previewSeason(planned!, { name: name.trim() || selected.name, images: images!, focus, palette })}
              rewardCatalog={rewardCatalog}
            />
          </div>
        </div>
      )}

      <Fold title="Rules for every season" note="Length, tasks a day and random items.">
        <SeasonRules
          template={data.template}
          busy={busy}
          onSave={(rules: AdminTemplate) =>
            void run(
              'rules',
              async () => {
                await request(`${API}/template`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(rules),
                });
                await load();
              },
              'Rules saved. Months that have not started now use them.',
            )
          }
        />
      </Fold>

      {pastSeasons.length > 0 && (
        <Fold title="Past seasons" note={`${pastSeasons.length} so far.`}>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {pastSeasons.map((season) => (
              <li key={season.id} className="flex items-center gap-3">
                <span className="block h-14 w-24 shrink-0 overflow-hidden rounded-xl bg-muted">
                  {coverOf(season.images) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={coverOf(season.images)} alt="" className="size-full object-cover" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-black text-foreground">{season.name}</span>
                  <span className="block text-[12.5px] font-medium text-muted-foreground">
                    {season.monthKey ? seasonMonthLabel(season.monthKey) : dateRange(season)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Fold>
      )}
      <SaveBar
        dirty={draftSeasons.length > 0}
        saving={busy === 'items'}
        onSave={() => void saveDrafts()}
        onDiscard={() => setDrafts({})}
        label={
          result?.type === 'error'
            ? result.message
            : `Unsaved prizes for ${draftSeasons.map((season) => (season.monthKey ? monthName(season.monthKey) : season.name)).join(', ')}`
        }
        saveLabel={draftSeasons.some((season) => seasonStatus(season, now) === 'live') ? 'Save for players' : 'Save prizes'}
      />
    </div>
  );
}
