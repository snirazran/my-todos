import connectMongo from '@/lib/mongoose';
import LeapConfigModel, {
  LEAP_CONFIG_ID,
  LEAP_CONFIG_VERSION,
  LEAP_DEFAULTS,
  DEFAULT_CHEST_FLIES,
  RETIRED_LEAGUE_LABELS,
  type LeapConfigDoc,
} from '@/lib/models/LeapConfig';
import {
  type BonusReward,
  type BonusRewards,
  type LeapConfigView,
  type LeapLeague,
} from './types';
import { BACKGROUNDS_RETIRED } from '@/lib/backgrounds/constants';

const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

const RETIRED_FIELDS = [
  'marks',
  'leapGiftTiers',
  'streakRungs',
  'multiplierCap',
  'leapBackEnabled',
  'lilies',
  'postSetEveryLeaps',
  'postSetRewards',
  'postSetPlusRewards',
  'hopFlies',
  'hopsPaidPerDay',
  'comebackFlies',
  'comebackLookbackDays',
  'comebacksPerDay',
  'luckyChancePercent',
  'luckyPityHops',
  'luckyDropsPerDay',
  'luckyDrops',
] as const;

const clampNumber = (
  value: unknown,
  fallback: number,
  bounds?: { min: number; max: number },
) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  if (!bounds) return n;
  return Math.min(bounds.max, Math.max(bounds.min, n));
};

const whole = (value: unknown, fallback: number, min = 0, max = 100000) =>
  Math.round(clampNumber(value, fallback, { min, max }));

export function sanitizeBonusRewards(value: unknown): BonusRewards {
  if (!Array.isArray(value)) return [];
  const out: BonusRewards = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const entry = raw as Record<string, unknown>;
    const amount =
      entry.amount === undefined ? undefined : whole(entry.amount, 1, 0);
    switch (entry.type) {
      case 'FLIES':
        out.push({ type: 'FLIES', amount: amount ?? 0 });
        break;
      case 'SHIELD':
        out.push({ type: 'SHIELD', amount: Math.max(1, amount ?? 1) });
        break;
      case 'RARITY_ITEM':
        if (typeof entry.rarity === 'string' && RARITIES.includes(entry.rarity)) {
          out.push({
            type: 'RARITY_ITEM',
            rarity: entry.rarity as 'epic',
            amount: Math.max(1, amount ?? 1),
          });
        }
        break;
      case 'BACKGROUND':
        if (!BACKGROUNDS_RETIRED && typeof entry.backgroundId === 'string' && entry.backgroundId) {
          out.push({ type: 'BACKGROUND', backgroundId: entry.backgroundId });
        }
        break;
      case 'BOX':
      case 'ITEM':
        if (typeof entry.itemId === 'string' && entry.itemId) {
          out.push({
            type: entry.type,
            itemId: entry.itemId,
            amount: Math.max(1, amount ?? 1),
          } as BonusReward);
        }
        break;
      default:
        break;
    }
  }
  return out;
}

function sanitizeList<T>(
  value: unknown,
  fallback: T[],
  map: (entry: Record<string, unknown>, index: number) => T | null,
): T[] {
  if (!Array.isArray(value)) return fallback;
  const out: T[] = [];
  value.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object') return;
    const mapped = map(raw as Record<string, unknown>, index);
    if (mapped) out.push(mapped);
  });
  return out;
}

const V7_GOALS = [7, 12, 18, 25, 35];

export function normalizeLeapConfig(
  doc: Partial<LeapConfigDoc> | null | undefined,
): LeapConfigView {
  const source = (doc ?? {}) as Record<string, unknown>;
  const leagues = sanitizeList<LeapLeague>(
    source.leagues,
    LEAP_DEFAULTS.leagues,
    (entry, index) => ({
      label:
        typeof entry.label === 'string' && entry.label.trim()
          ? entry.label.trim().slice(0, 40)
          : 'Lily',
      taskGoal: whole(
        source.configVersion === 7 && entry.taskGoal === V7_GOALS[index]
          ? undefined
          : entry.taskGoal,
        LEAP_DEFAULTS.leagues[index]?.taskGoal ?? 3, 2, 500,
      ),
      weeksToAdvance: whole(entry.weeksToAdvance || undefined, Math.min(index + 1, 52), 1, 52),
      weekRewards: sanitizeBonusRewards(entry.weekRewards),
      plusWeekRewards:
        entry.plusWeekRewards === undefined
          ? LEAP_DEFAULTS.leagues[index]?.plusWeekRewards ?? []
          : sanitizeBonusRewards(entry.plusWeekRewards),
    }),
  );
  if (leagues.length && leagues !== LEAP_DEFAULTS.leagues) {
    leagues[leagues.length - 1].weeksToAdvance = 0;
  }
  return {
    isActive:
      typeof source.isActive === 'boolean'
        ? source.isActive
        : LEAP_DEFAULTS.isActive,
    firstHopRewards:
      source.firstHopRewards === undefined
        ? LEAP_DEFAULTS.firstHopRewards
        : sanitizeBonusRewards(source.firstHopRewards),
    leagues: leagues.length ? leagues : LEAP_DEFAULTS.leagues,
  };
}

const LEGACY_LEAP_HELP_TEXTS = [
  'Pick this week’s area on the Quests page and commit to one thing in it.',
  'Tick off a task that repeats. Every one is a hop toward your Leap.',
  'Tick off a task that repeats. Every one counts toward your weekly league.',
];
const LEAP_HELP_TEXT = 'Finish a task to earn a hop in your weekly league.';

async function refreshLeapOnboardingCopy() {
  const { default: QuestTemplateModel } = await import('@/lib/models/QuestTemplate');
  const { default: QuestModel } = await import('@/lib/models/Quest');
  const filter = {
    'logic.metricKey': 'focus_tag_linked',
    'logic.helpText': { $in: LEGACY_LEAP_HELP_TEXTS },
  };
  const update = { $set: { 'logic.$[block].helpText': LEAP_HELP_TEXT } };
  const options = {
    arrayFilters: [
      {
        'block.metricKey': 'focus_tag_linked',
        'block.helpText': { $in: LEGACY_LEAP_HELP_TEXTS },
      },
    ],
  };
  await QuestTemplateModel.updateMany(filter, update, options);
  await QuestModel.updateMany(filter, update, options);
}

function withChestFlies(rewards: unknown, amount: number) {
  const list = sanitizeBonusRewards(rewards);
  if (amount <= 0 || list.some((reward) => reward.type === 'FLIES')) return list;
  return [{ type: 'FLIES' as const, amount }, ...list];
}

async function upgradeLeapConfig(doc: LeapConfigDoc) {
  const unset: Record<string, ''> = {};
  for (const field of RETIRED_FIELDS) {
    if ((doc as unknown as Record<string, unknown>)[field] !== undefined) {
      unset[field] = '';
    }
  }
  const set: Record<string, unknown> = { configVersion: LEAP_CONFIG_VERSION };
  const leagues = (doc as unknown as { leagues?: unknown }).leagues;
  if (!Array.isArray(leagues)) {
    set.leagues = LEAP_DEFAULTS.leagues;
  } else if (doc.configVersion === 6 || doc.configVersion === 7) {
    // Update scoring only. Keep customized names, rewards and task goals.
    const normalized = normalizeLeapConfig(doc).leagues;
    leagues.forEach((_, index) => {
      set[`leagues.${index}.taskGoal`] = normalized[index].taskGoal;
      set[`leagues.${index}.weeksToAdvance`] = normalized[index].weeksToAdvance;
    });
  } else {
    set.leagues = leagues.map((entry, index) => {
      if (!entry || typeof entry !== 'object') return entry;
      const fallback = LEAP_DEFAULTS.leagues[index];
      const raw = entry as Record<string, unknown>;
      const chestFlies =
        DEFAULT_CHEST_FLIES[index] ??
        DEFAULT_CHEST_FLIES[DEFAULT_CHEST_FLIES.length - 1];
      return {
        label:
          fallback && raw.label === RETIRED_LEAGUE_LABELS[index]
            ? fallback.label
            : raw.label,
        taskGoal: whole(raw.taskGoal, fallback?.taskGoal ?? 3, 2, 500),
        weeksToAdvance: index === leagues.length - 1 ? 0 : index + 1,
        weekRewards: withChestFlies(raw.weekRewards, chestFlies),
        plusWeekRewards: withChestFlies(
          raw.plusWeekRewards === undefined
            ? fallback?.plusWeekRewards ?? []
            : raw.plusWeekRewards,
          chestFlies,
        ),
      };
    });
  }
  await LeapConfigModel.updateOne(
    { configId: LEAP_CONFIG_ID, configVersion: doc.configVersion ?? { $exists: false } },
    { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
    { strict: false },
  );
  if (doc.configVersion !== 7) await refreshLeapOnboardingCopy().catch(() => {});
}

let cached: { at: number; value: LeapConfigView } | null = null;
const CACHE_MS = 30_000;

export function clearLeapConfigCache() {
  cached = null;
}

export async function loadLeapConfig(): Promise<LeapConfigView> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  await connectMongo();
  let doc = await LeapConfigModel.findOne({ configId: LEAP_CONFIG_ID })
    .lean<LeapConfigDoc>()
    .exec();
  if (!doc) {
    try {
      const created = await LeapConfigModel.create({
        configId: LEAP_CONFIG_ID,
        configVersion: LEAP_CONFIG_VERSION,
        ...LEAP_DEFAULTS,
      });
      doc = created.toObject() as LeapConfigDoc;
      await refreshLeapOnboardingCopy().catch(() => {});
    } catch {
      doc = await LeapConfigModel.findOne({ configId: LEAP_CONFIG_ID })
        .lean<LeapConfigDoc>()
        .exec();
    }
  } else if ((doc.configVersion ?? 0) < LEAP_CONFIG_VERSION) {
    await upgradeLeapConfig(doc).catch(() => {});
    doc = await LeapConfigModel.findOne({ configId: LEAP_CONFIG_ID })
      .lean<LeapConfigDoc>()
      .exec();
  }
  const value = normalizeLeapConfig(doc);
  cached = { at: Date.now(), value };
  return value;
}

export async function saveLeapConfig(input: unknown): Promise<LeapConfigView> {
  const next = normalizeLeapConfig(input as Partial<LeapConfigDoc>);
  await connectMongo();
  await LeapConfigModel.updateOne(
    { configId: LEAP_CONFIG_ID },
    { $set: { ...next, configVersion: LEAP_CONFIG_VERSION } },
    { upsert: true },
  );
  clearLeapConfigCache();
  return next;
}
