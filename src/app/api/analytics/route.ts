import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import { readAdIdentity, saveAdIdentity } from '@/lib/adpixels/identity';
import { saveFirstTouch } from '@/lib/attribution/server';
import {
  ANALYTICS_EVENT_SET,
  type AnalyticsEventName,
  type AnalyticsPlatform,
} from '@/lib/analytics/events';

const CLIENT_EVENTS = new Set([
  'app_opened',
  'page_viewed',
  'starter_plan_shown',
  'habit_idea_added',
  'planner_entry_tapped',
  'ad_requested',
  'ad_impression',
  'ad_completed',
  'ad_dismissed',
  'ad_failed',
  'skip_ads_offered',
  'plus_ending_viewed',
  'plus_ending_tapped',
  'plus_cancel_viewed',
  'plus_cancel_kept',
  'plus_cancel_continued',
  'plus_welcome_step',
  'onboarding_step_viewed',
  'first_run_step',
  'xplat_banner_shown',
  'xplat_banner_dismissed',
  'xplat_banner_tapped',
  'xplat_gift_shown',
  'xplat_gift_claimed',
  'guest_account_linked',
  'guest_save_prompt',
  'calendar_connect_viewed',
  'paywall_viewed',
  'paywall_prices_failed',
  'paywall_plan_selected',
  'paywall_compare_viewed',
  'paywall_step_viewed',
  'paywall_world_viewed',
  'paywall_world_left',
  'paywall_moment_assigned',
  'paywall_cta_tapped',
  'paywall_account_required',
  'paywall_account_result',
  'paywall_restore_result',
  'paywall_dismissed',
  'purchase_started',
  'purchase_completed',
  'purchase_cancelled',
  'purchase_failed',
  'store_product_purchase_started',
  'store_product_purchase_completed',
  'store_product_purchase_cancelled',
  'store_product_purchase_failed',
  'app_review_requested',
  'app_review_skipped',
  'app_review_suppressed',
  'try_funnel_viewed',
  'try_task_added',
  'try_task_completed',
  'try_gift_opened',
  'try_signin_started',
  'try_signin_skipped',
  'try_signup_completed',
  'try_gift_claimed',
  'try_cosmetic_previewed',
  'try_continued',
  'try_store_clicked',
  'fly_game_viewed',
  'fly_game_started',
  'fly_game_completed',
  'fly_game_shared',
  'question_shared',
  'question_vote_opened',
  'question_voted',
  'fly_game_signup_clicked',
  'fly_shop_viewed',
  'fly_pack_selected',
  'fly_pack_purchase_started',
  'fly_pack_purchase_cancelled',
  'fly_pack_purchase_failed',
  'referral_invite_shared',
  'referral_invite_opened',
  'friend_link_shared',
  'friend_link_opened',
  'notification_opened',
  'wishlist_opened',
  'shop_fitting_summary',
  'shield_sheet_opened',
  'shield_purchased',
  'buddy_flow_opened',
  'buddy_friend_picked',
  'buddy_goal_composed',
  'buddy_invite_attempted',
  'buddy_invite_failed',
  'buddy_share_interrupted',
  'focus_nudge_shown',
  'focus_nudge_accepted',
  'focus_nudge_dismissed',
  'tryon_shown',
  'tryon_kept',
  'tryon_dismissed',
  'style_shuffle_opened',
  'style_shuffle_used',
  'style_shuffle_auto_set',
  'style_shuffle_nudge_shown',
  'look_reaction_seen',
  'ad_ready',
  'ad_consent_resolved',
  'ad_consent_failed',
  'tracking_permission_result',
  'notification_permission_result',
]);

const SIGNED_OUT_EVENTS = new Set([
  'app_opened',
  'page_viewed',
  'tracking_permission_result',
  'notification_permission_result',
  'starter_plan_shown',
  'onboarding_step_viewed',
  'referral_invite_opened',
  'friend_link_opened',
  'question_vote_opened',
  'question_voted',
]);

function allowedSignedOut(name: string) {
  return SIGNED_OUT_EVENTS.has(name) || name.startsWith('try_') || name.startsWith('fly_game_');
}

function inferPlatform(req: NextRequest): AnalyticsPlatform {
  const requested = req.headers.get('x-frogress-platform');
  if (requested === 'ios' || requested === 'android' || requested === 'web') return requested;
  const ua = req.headers.get('user-agent')?.toLowerCase() ?? '';
  if (ua.includes('frogress') && ua.includes('android')) return 'android';
  if (ua.includes('frogress') && (ua.includes('iphone') || ua.includes('ipad'))) return 'ios';
  return 'web';
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  const anonymousId =
    typeof body.anonymousId === 'string' && /^[0-9a-f-]{36}$/i.test(body.anonymousId)
      ? body.anonymousId
      : undefined;
  let userId: string;
  let authenticated = true;
  try {
    userId = await requireUserId();
  } catch {
    authenticated = false;
    if (!anonymousId) return new NextResponse(null, { status: 204 });
    userId = `anonymous:${anonymousId}`;
  }

  const name = typeof body.name === 'string' ? body.name : '';
  if (!ANALYTICS_EVENT_SET.has(name)) {
    return NextResponse.json({ error: 'Unknown analytics event' }, { status: 400 });
  }
  if (!CLIENT_EVENTS.has(name)) {
    return NextResponse.json({ error: 'Server analytics event required' }, { status: 400 });
  }
  if (!authenticated && !allowedSignedOut(name)) {
    return new NextResponse(null, { status: 204 });
  }

  const platform = inferPlatform(req);

  if (authenticated) {
    void saveAdIdentity(
      userId,
      readAdIdentity(req, { ttclid: body.ttclid, consent: body.adConsent }),
    );
    if (body.touch) void saveFirstTouch(userId, body.touch, platform);
  }

  await recordAnalyticsEvent({
    userId,
    name: name as AnalyticsEventName,
    source: 'client',
    platform,
    sessionId: typeof body.sessionId === 'string' ? body.sessionId : undefined,
    anonymousId,
    properties:
      body.properties && typeof body.properties === 'object'
        ? (body.properties as Record<string, unknown>)
        : undefined,
  });

  return new NextResponse(null, { status: 204 });
}
