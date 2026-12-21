import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import CampaignUserStateModel from '@/lib/models/CampaignUserState';
import CampaignModel from '@/lib/models/Campaign';
import { nextRound } from '@/lib/campaigns/eligibility';
import { recapWeek } from '@/lib/campaigns/recapWeek';
import { recordAnalyticsEvent } from '@/lib/analytics/server';

const EVENTS = ['impression', 'click', 'dismiss', 'convert'] as const;
type CampaignEvent = (typeof EVENTS)[number];

const ANALYTICS_NAME = {
  impression: 'campaign_shown',
  click: 'campaign_clicked',
  dismiss: 'campaign_dismissed',
  convert: 'campaign_converted',
} as const;

export async function POST(req: NextRequest) {
  try {
    const decoded = await requireAuth();
    const body = (await req.json().catch(() => ({}))) as {
      campaignId?: string;
      event?: CampaignEvent;
      elementId?: string;
      week?: string;
      round?: number;
    };
    const campaignId = body.campaignId?.trim();
    const event = body.event;
    if (!campaignId || !event || !EVENTS.includes(event)) {
      return NextResponse.json({ error: 'Invalid event' }, { status: 400 });
    }

    await connectMongo();

    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const inc: Record<string, number> = {};
    const set: Record<string, unknown> = {};
    if (event === 'impression') {
      inc.impressions = 1;
      set.lastShownAt = now;
      if (recapWeek(body.week)) set.lastWeek = body.week;
      const existing = await CampaignUserStateModel.findOne(
        { userId: decoded.uid, campaignId },
      ).lean();
      if (existing && body.round && body.round === (existing.round ?? 0) + 1) {
        const campaign = await CampaignModel.findOne({ id: campaignId }).lean();
        if (!campaign || !nextRound(campaign, existing, now)) {
          return NextResponse.json({ error: 'Window unavailable' }, { status: 409 });
        }
        const restarted = await CampaignUserStateModel.updateOne(
          { _id: existing._id, firstShownAt: existing.firstShownAt, converted: { $ne: true }, checkout: { $exists: false } },
          { $set: { firstShownAt: now, round: body.round, impressions: 0, dismissals: 0, dayCount: 0 } },
        );
        if (!restarted.modifiedCount) return NextResponse.json({ error: 'Window changed' }, { status: 409 });
      } else if ((body.round ?? 0) !== (existing?.round ?? 0)) {
        return NextResponse.json({ error: 'Window changed' }, { status: 409 });
      } else if (!existing?.firstShownAt) {
        // A simultaneous first view on another device must never extend the deadline.
        await CampaignUserStateModel.updateOne(
          { userId: decoded.uid, campaignId, firstShownAt: null },
          { $set: { firstShownAt: now } }, { upsert: true },
        ).catch((err) => { if (err.code !== 11000) throw err; });
      }
      if (existing?.dayKey === today) {
        inc.dayCount = 1;
      } else {
        set.dayKey = today;
        set.dayCount = 1;
      }
    }
    if (event === 'click') {
      inc.clicks = 1;
      // Which button on the artwork was pressed, so a canvas popup can be read
      // element by element instead of as one undifferentiated click.
      const elementId = body.elementId?.trim().slice(0, 40);
      if (elementId && /^[\w-]+$/.test(elementId)) {
        inc[`elementClicks.${elementId}`] = 1;
      }
    }
    if (event === 'dismiss') inc.dismissals = 1;
    if (event === 'convert') {
      set.converted = true;
      set.convertedAt = now;
    }

    await CampaignUserStateModel.updateOne(
      { userId: decoded.uid, campaignId },
      {
        ...(Object.keys(inc).length ? { $inc: inc } : {}),
        ...(Object.keys(set).length ? { $set: set } : {}),
        $setOnInsert: { userId: decoded.uid, campaignId },
      },
      { upsert: true },
    );

    void recordAnalyticsEvent({
      name: ANALYTICS_NAME[event],
      userId: decoded.uid,
      properties: { campaign_id: campaignId, element_id: body.elementId ?? null },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}
