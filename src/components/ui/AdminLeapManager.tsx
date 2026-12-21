'use client';

import React, { useMemo, useState } from 'react';
import { ChevronRight, Plus, Trash2 } from 'lucide-react';
import {
  AdminCard,
  ConfigShell,
  Field,
  FieldGrid,
  NumberInput,
  PageTabs,
  PondButton,
  ResetLink,
  SaveBar,
  ToggleRow,
  inputClass,
} from '@/components/admin/kit';
import { RewardEditButton, RewardStrip } from '@/components/admin/pickers';
import { useAdminConfig } from '@/components/admin/useAdminConfig';
import type { QuestRewardCatalogItem } from '@/components/ui/QuestCards';
import type { QuestReward, QuestRewards } from '@/lib/quests/types';
import {
  type BonusRarity,
  type BonusReward,
  type BonusRewards,
  type LeapConfigView,
  type LeapLeague,
} from '@/lib/leap/types';
import { DEFAULT_LEAP_TASK_GOAL } from '@/lib/leap/defaults';
import { cn } from '@/lib/utils';

const RARITIES: BonusRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const LEAGUE_EMOJI = ['🍃', '🌱', '🌸', '💐', '🏡', '🌳', '🌺'];

type Section = 'leagues' | 'week' | 'welcome';

const isTileReward = (reward: BonusReward): reward is QuestReward =>
  reward.type !== 'SHIELD' && reward.type !== 'RARITY_ITEM';

const shieldAmount = (rewards: BonusRewards) =>
  rewards.reduce(
    (total, reward) => (reward.type === 'SHIELD' ? total + Math.max(1, Math.floor(reward.amount ?? 1)) : total),
    0,
  );

const rarityDraw = (rewards: BonusRewards) =>
  (rewards.find((reward) => reward.type === 'RARITY_ITEM') as { rarity: BonusRarity } | undefined)?.rarity ?? '';

function PrizeLane({
  rewards,
  rewardCatalog,
  rewardItems,
  onChange,
}: {
  rewards: BonusRewards;
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  rewardItems: QuestRewardCatalogItem[];
  onChange: (next: BonusRewards) => void;
}) {
  const tiles = rewards.filter(isTileReward);
  const shields = shieldAmount(rewards);
  const rarity = rarityDraw(rewards);

  const rebuild = (args: { tiles?: QuestRewards; shields?: number; rarity?: BonusRarity | '' }) => {
    const merged: BonusRewards = [...(args.tiles ?? tiles)];
    const nextShields = args.shields ?? shields;
    const nextRarity = args.rarity ?? rarity;
    if (nextShields > 0) merged.push({ type: 'SHIELD', amount: nextShields });
    if (nextRarity) merged.push({ type: 'RARITY_ITEM', rarity: nextRarity });
    onChange(merged);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex min-h-[44px] flex-wrap items-center gap-2">
        <RewardStrip
          rewards={tiles}
          rewardCatalog={rewardCatalog}
          empty="Nothing"
          extra={
            shields > 0 || rarity ? (
              <>
                {shields > 0 ? (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[12px] font-black text-emerald-700 dark:text-emerald-400">
                    +{shields} Lily Pad{shields === 1 ? '' : 's'}
                  </span>
                ) : null}
                {rarity ? (
                  <span className="rounded-full bg-violet-500/15 px-2.5 py-1 text-[12px] font-black capitalize text-violet-700 dark:text-violet-400">
                    + a {rarity} item
                  </span>
                ) : null}
    </>
            ) : undefined
          }
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <RewardEditButton
          rewards={tiles}
          rewardCatalog={rewardCatalog}
          rewardItems={rewardItems}
          onChange={(next) => rebuild({ tiles: next })}
        />
        <label className="flex items-center gap-1.5 text-[12px] font-black text-muted-foreground">
          🪷
          <span className="w-[64px]">
            <NumberInput value={shields} max={5} onChange={(next) => rebuild({ shields: next })} />
          </span>
        </label>
        <select
          value={rarity}
          onChange={(event) => rebuild({ rarity: event.target.value as BonusRarity | '' })}
          className={cn(inputClass, 'w-auto text-[12px]')}
          aria-label="Guaranteed rarity item"
        >
          <option value="">No rarity item</option>
          {RARITIES.map((entry) => (
            <option key={entry} value={entry}>
              + {entry} item
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export function AdminLeapManager() {
  const leap = useAdminConfig<LeapConfigView>({
    url: '/api/admin/leap',
    read: (payload) => payload?.config,
  });
  const [section, setSection] = useState<Section>('leagues');
  const [leagueIndex, setLeagueIndex] = useState(0);
  const config = leap.config;
  const defaults = (leap.payload?.defaults ?? null) as LeapConfigView | null;
  const catalog = (leap.payload?.catalog ?? []) as QuestRewardCatalogItem[];
  const rewardCatalog = useMemo(
    () => Object.fromEntries(catalog.map((item) => [item.id, item])) as Record<string, QuestRewardCatalogItem>,
    [catalog],
  );

  const patchLeague = (index: number, next: Partial<LeapLeague>) =>
    leap.set((prev) => ({ ...prev, leagues: prev.leagues.map((entry, i) => (i === index ? { ...entry, ...next } : entry)) }));

  const lane = (rewards: BonusRewards, onChange: (next: BonusRewards) => void) => (
    <PrizeLane rewards={rewards} rewardCatalog={rewardCatalog} rewardItems={catalog} onChange={onChange} />
  );

  const league = config?.leagues[Math.min(leagueIndex, Math.max(0, (config?.leagues.length ?? 1) - 1))];
  const safeLeagueIndex = config ? Math.min(leagueIndex, Math.max(0, config.leagues.length - 1)) : 0;
  const weeksToReach = config?.leagues.slice(0, safeLeagueIndex)
    .reduce((total, entry) => total + entry.weeksToAdvance, 0) ?? 0;

  return (
    <ConfigShell loading={leap.loading} error={leap.error}>
      {config ? (
        <div className="space-y-5">
          <AdminCard bodyClassName="p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-4">
              <div className="min-w-0 flex-1">
                <ToggleRow
                  title={config.isActive ? 'Leap is live' : 'Leap is off'}
                  description="Each completed task earns one hop. Reach the weekly task goal to unlock the gift and advance."
                  checked={config.isActive}
                  onChange={(isActive) => leap.patch({ isActive })}
                />
              </div>
              {defaults ? <ResetLink onClick={() => leap.set(() => ({ ...defaults }))}>Load defaults</ResetLink> : null}
            </div>
          </AdminCard>

          <PageTabs<Section>
            value={section}
            onChange={setSection}
            options={[
              { value: 'leagues', label: 'Leagues & gifts', badge: config.leagues.length },
              { value: 'week', label: 'Weekly goals' },
              { value: 'welcome', label: 'Welcome gift' },
            ]}
          />

          {section === 'leagues' ? (
            <div className="space-y-4">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {config.leagues.map((entry, index) => (
                  <React.Fragment key={index}>
                    {index > 0 ? <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" /> : null}
                    <button
                      type="button"
                      onClick={() => setLeagueIndex(index)}
                      className={cn(
                        'flex shrink-0 items-center gap-2 rounded-2xl border px-3 py-2 text-left transition',
                        index === safeLeagueIndex
                          ? 'border-primary/40 bg-primary/10 shadow-[0_3px_0_0_hsl(var(--primary)/0.25)]'
                          : 'border-border/70 bg-card shadow-[0_3px_0_0_hsl(var(--border))] hover:bg-muted/40',
                      )}
                    >
                      <span className="text-[20px]">{LEAGUE_EMOJI[index % LEAGUE_EMOJI.length]}</span>
                      <span>
                        <span className="block text-[13px] font-black leading-tight">{entry.label || `League ${index + 1}`}</span>
                        <span className="block text-[11px] font-bold text-muted-foreground">
                          Gift at {entry.taskGoal} tasks
                        </span>
                      </span>
                    </button>
                  </React.Fragment>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const last = config.leagues[config.leagues.length - 1];
                    leap.patch({
                      leagues: [
                        ...config.leagues.map((entry, i) => i === config.leagues.length - 1
                          ? { ...entry, weeksToAdvance: Math.min(i + 1, 52) }
                          : entry),
                        {
                          label: 'New Lily',
                          taskGoal: DEFAULT_LEAP_TASK_GOAL,
                          weeksToAdvance: 0,
                          weekRewards: last?.weekRewards ?? [],
                          plusWeekRewards: last?.plusWeekRewards ?? [],
                        },
                      ],
                    });
                    setLeagueIndex(config.leagues.length);
                  }}
                  className="ml-1 flex h-[52px] shrink-0 items-center gap-1.5 rounded-2xl border-2 border-dashed border-border px-3 text-[12px] font-black text-muted-foreground transition hover:border-primary/40 hover:text-primary"
                >
                  <Plus className="h-4 w-4" />
                  League
                </button>
              </div>

              {league ? (
                <AdminCard
                  title={league.label || `League ${safeLeagueIndex + 1}`}
                  subtitle={
                    safeLeagueIndex === 0
                      ? 'Everyone starts here.'
                      : `Reached after ${weeksToReach} successful week${weeksToReach === 1 ? '' : 's'}.`
                  }
                  icon={<span className="text-[20px]">{LEAGUE_EMOJI[safeLeagueIndex % LEAGUE_EMOJI.length]}</span>}
                  actions={
                    config.leagues.length > 1 ? (
                      <PondButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          leap.patch({ leagues: config.leagues.filter((_, i) => i !== safeLeagueIndex)
                            .map((entry, i, list) => i === list.length - 1 ? { ...entry, weeksToAdvance: 0 } : entry) });
                          setLeagueIndex(Math.max(0, safeLeagueIndex - 1));
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                        Remove
                      </PondButton>
                    ) : null
                  }
                >
                  <div className="space-y-5">
                    <FieldGrid cols={2}>
                      <Field label="Name">
                        <input
                          value={league.label}
                          onChange={(event) => patchLeague(safeLeagueIndex, { label: event.target.value })}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Gift opens at" hint="Completed tasks per week.">
                        <NumberInput value={league.taskGoal} min={2} max={500} suffix="tasks" onChange={(taskGoal) => patchLeague(safeLeagueIndex, { taskGoal })} />
                      </Field>
                      {safeLeagueIndex < config.leagues.length - 1 && (
                        <Field label="Weeks to advance" hint="Weeks that meet the goal. They can be spread out.">
                          <NumberInput value={league.weeksToAdvance} min={1} max={52} suffix="weeks" onChange={(weeksToAdvance) => patchLeague(safeLeagueIndex, { weeksToAdvance })} />
                        </Field>
                      )}
                    </FieldGrid>

                    <div className="overflow-hidden rounded-2xl border border-border/70">
                      <div className="hidden grid-cols-[10rem_1fr_1fr] bg-muted/50 text-[11px] font-black uppercase tracking-[0.08em] text-muted-foreground md:grid">
                        <span className="px-4 py-2" />
                        <span className="px-4 py-2">Everyone</span>
                        <span className="px-4 py-2">Plus second gift</span>
                      </div>
                      {(
                        [
                          { title: 'Weekly gift', note: 'Opened each week the goal is hit in this league.', free: 'weekRewards', plus: 'plusWeekRewards' },
                        ] as const
                      ).map((row) => (
                        <div key={row.title} className="grid gap-3 border-t border-border/60 p-4 first:border-t-0 md:grid-cols-[10rem_1fr_1fr] md:gap-0 md:p-0">
                          <div className="md:px-4 md:py-4">
                            <p className="text-[14px] font-black">{row.title}</p>
                            <p className="text-[12px] font-medium text-muted-foreground">{row.note}</p>
                          </div>
                          <div className="md:border-l md:border-border/60 md:px-4 md:py-4">
                            <p className="mb-1.5 text-[11px] font-black uppercase tracking-[0.08em] text-muted-foreground md:hidden">Everyone</p>
                            {lane(league[row.free], (next) => patchLeague(safeLeagueIndex, { [row.free]: next } as Partial<LeapLeague>))}
                          </div>
                          <div className="rounded-xl bg-amber-400/[0.07] p-3 md:rounded-none md:border-l md:border-border/60 md:px-4 md:py-4">
                            <p className="mb-1.5 text-[11px] font-black uppercase tracking-[0.08em] text-amber-700 dark:text-amber-400 md:hidden">Plus second gift</p>
                            {lane(league[row.plus], (next) => patchLeague(safeLeagueIndex, { [row.plus]: next } as Partial<LeapLeague>))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-[12px] font-medium text-muted-foreground">
                      🪷 adds Lily Pads (held back once the shield pool is full). The rarity item draws a random item of that rarity.
                    </p>
                  </div>
                </AdminCard>
              ) : null}
            </div>
          ) : null}

          {section === 'welcome' ? (
            <AdminCard
              title="Welcome gift"
              subtitle="Given once, the first time a player ever finishes a task. It opens from the join screen."
              icon={<span className="text-[20px]">🎁</span>}
            >
              {lane(config.firstHopRewards, (firstHopRewards) => leap.patch({ firstHopRewards }))}
            </AdminCard>
          ) : null}

          {section === 'week' ? (
            <AdminCard
              title="Weekly goals"
              subtitle="Tasks can all be finished in a day. Each week that meets the goal earns a gift. A missed week keeps all progress."
            >
              <div className="divide-y">
                {config.leagues.map((entry, index) => {
                  return (
                    <button key={index} type="button" className="flex w-full flex-wrap items-center justify-between gap-3 py-4 text-left"
                      onClick={() => { setLeagueIndex(index); setSection('leagues'); }}>
                      <span className="font-bold">{entry.label}</span>
                      <span className="text-sm tabular-nums text-muted-foreground">
                        {entry.taskGoal} tasks per week · {entry.weeksToAdvance
                          ? `${entry.weeksToAdvance} qualifying week${entry.weeksToAdvance === 1 ? '' : 's'} to advance`
                          : 'Top league'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </AdminCard>
          ) : null}

        </div>
      ) : null}
      <SaveBar
        dirty={leap.dirty}
        saving={leap.saving}
        onSave={() => void leap.save()}
        onDiscard={leap.discard}
        label="Leap has unsaved changes"
      />
    </ConfigShell>
  );
}
