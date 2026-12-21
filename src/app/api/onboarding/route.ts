export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import UserModel from '@/lib/models/User';
import connectMongo from '@/lib/mongoose';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import { excludeUserFromStats, isStatsExcludedFrogName } from '@/lib/analytics/statsExclusion';
import { findStarterSkin } from '@/lib/skins/starterSkins';
import { getCachedCatalog } from '@/lib/skins/getCatalog';
import { isFrogTraitId, startingFrogTraits } from '@/lib/frogTraits';

const VALID_AGE_RANGES = new Set(['under-18', '18-24', '25-34', '35-44', '45-54', '55-64', '65-plus']);
const VALID_ABOUT_GENDERS = new Set(['male', 'female', 'non-binary', 'prefer-not']);
const VALID_USED_BEFORE = new Set(['first-time', 'starting-fresh']);
const MAX_ONBOARDING_KEYS = 100;
const MAX_ONBOARDING_VALUES_PER_KEY = 20;
const MAX_ONBOARDING_VALUE_LENGTH = 80;
// Discontinued onboarding questions — never persist these again.
// "Energy & Creativity": sleepDuration, wakeEase, dayActivity
// "How's Life": overwhelmedFrequency, supportCircle, routineHappiness
const DISCONTINUED_ONBOARDING_KEYS = new Set([
  'sleepDuration',
  'wakeEase',
  'dayActivity',
  'overwhelmedFrequency',
  'supportCircle',
  'routineHappiness',
]);

function sanitizeOnboardingResponses(value: unknown): Record<string, string[]> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;

  const entries = Object.entries(value);
  const sanitized: Record<string, string[]> = {};

  for (const [rawKey, rawValues] of entries.slice(0, MAX_ONBOARDING_KEYS)) {
    const key = rawKey.trim().slice(0, 64);
    if (!key || DISCONTINUED_ONBOARDING_KEYS.has(key) || !Array.isArray(rawValues)) continue;

    const values = rawValues
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim().slice(0, MAX_ONBOARDING_VALUE_LENGTH))
      .filter(Boolean)
      .slice(0, MAX_ONBOARDING_VALUES_PER_KEY);

    if (values.length > 0) {
      sanitized[key] = values;
    }
  }

  return Object.keys(sanitized).length > 0 ? sanitized : undefined;
}

export async function POST(req: Request) {
  let uid: string;
  try {
    uid = await requireUserId();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    let body: {
      frogName?: unknown;
      humanName?: unknown;
      ageRange?: unknown;
      aboutGender?: unknown;
      usedBefore?: unknown;
      onboardingResponses?: unknown;
      starterSkin?: unknown;
      frogTrait?: unknown;
      skippedFocusAreas?: unknown;
    } = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const frogName =
      typeof body.frogName === 'string' && body.frogName.trim()
        ? body.frogName.trim().slice(0, 24)
        : 'Cookie';
    const humanName =
      typeof body.humanName === 'string' && body.humanName.trim()
        ? body.humanName.trim().slice(0, 40)
        : undefined;
    const ageRange =
      typeof body.ageRange === 'string' && VALID_AGE_RANGES.has(body.ageRange)
        ? body.ageRange
        : undefined;
    const aboutGender =
      typeof body.aboutGender === 'string' && VALID_ABOUT_GENDERS.has(body.aboutGender)
        ? body.aboutGender
        : undefined;
    const usedBefore =
      typeof body.usedBefore === 'string' && VALID_USED_BEFORE.has(body.usedBefore)
        ? body.usedBefore
        : undefined;
    const onboardingResponses = sanitizeOnboardingResponses(body.onboardingResponses);
    const starterSkinIndex = findStarterSkin(body.starterSkin).riveIndex;
    const frogTraits = startingFrogTraits(isFrogTraitId(body.frogTrait) ? body.frogTrait : null);

    await connectMongo();

    const existing = await UserModel.findById(uid)
      .select('onboardingCompleted excludeFromStats')
      .lean();
    if (!existing) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    if (existing.onboardingCompleted) {
      return NextResponse.json({ ok: true, alreadyOnboarded: true });
    }

    const starterSkin = starterSkinIndex
      ? (await getCachedCatalog()).find(
          (item) => item.slot === 'skin' && item.riveIndex === starterSkinIndex,
        )?.id
      : undefined;

    await UserModel.updateOne(
      { _id: uid },
      {
        $set: {
          onboardingCompleted: true,
          'seenIntros.firstHome': false,
          // Starting with the basics is a choice. Don't immediately re-open the
          // focus-area picker over the first visit to Today.
          ...(body.skippedFocusAreas === true ? { 'focusProfile.completedAt': new Date() } : {}),
          frogName,
          ...(humanName ? { name: humanName } : {}),
          ...(ageRange ? { ageRange } : {}),
          ...(aboutGender ? { aboutGender } : {}),
          ...(usedBefore ? { usedBefore } : {}),
          ...(onboardingResponses ? { onboardingResponses } : {}),
          ...(starterSkin ? { 'wardrobe.equipped.skin': starterSkin } : {}),
        },
        $max: {
          ...Object.fromEntries(
            Object.entries(frogTraits).map(([id, value]) => [`frogTraits.${id}`, value]),
          ),
          ...(starterSkin ? { [`wardrobe.inventory.${starterSkin}`]: 1 } : {}),
        },
      },
    );
    if (isStatsExcludedFrogName(frogName) && existing.excludeFromStats === undefined) {
      await excludeUserFromStats(uid);
    }
    await recordAnalyticsEvent({
      userId: uid,
      name: 'onboarding_completed',
      properties: {
        method: usedBefore ?? 'unspecified',
      },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Failed to save onboarding' }, { status: 500 });
  }
}
