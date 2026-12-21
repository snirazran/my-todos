import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { requireUserId } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import { readReport, reportContext } from '@/lib/insights/server';
import { weeklyFacts } from '@/lib/campaigns/weeklyFacts';
import { z } from 'zod';
import WeeklyInsightModel from '@/lib/models/WeeklyInsight';
import { byteLength, paidCall } from '@/lib/aiBudget';

export const dynamic = 'force-dynamic';

const MODEL = 'claude-haiku-4-5';
const MAX_TOKENS = 700;
const PROMPT_VERSION = 5;

const SYSTEM = `You coach one Frogress user in plain, kind English. Read lastFullWeek against
precedingWeek and the individual days, including days without plans. An observation
marked "Over 8 weeks" is background, never the result of this week. Recurring rows
are anonymous habits, not separate additional tasks. Missing baselines mean unknown.

Find one useful tension, not a score. More tasks done despite a lower percentage?
A return after a gap? A recurring commitment held up while the rest got busy?
Consider counterexamples. If no comparison holds, stick to one observed day.
Give credit for something specific. Never infer feelings, motivation, work hours
or causes. Don't diagnose, shame, imply that rest is failure, or invent context.
A check-off time isn't a work time. No emoji, markdown, greetings, generic praise,
or requests to do more. Use "you" for reflection, first person for plans.

Choose the most relevant zero-based observation index. Its exact evidence will
be printed separately. Do not repeat it. Use no digits or statistical claims in
your prose. Explain a plausible interpretation tentatively, tied to that evidence.
Propose one tiny, reversible experiment for this new week with a distinct cue
and an observable action. Give a smaller fallback for a busy day and a specific
question the user can answer at week's end to decide whether it helped.

Return only JSON:
{"observation":0,"headline":"specific, up to seven words","takeaway":"one interpretation, up to 24 words","focus":"When ... I’ll ...","backup":"If ... I’ll ...","check":"one short review question?"}`;

const line = (max: number) => z.string().trim().min(4).max(max).regex(/^[^0-9\n]*$/);
const schema = z.object({
  observation: z.number().int().nonnegative(),
  headline: line(75), takeaway: line(210), focus: line(160), backup: line(140), check: line(140),
});

// Campaign readiness never initiates a billable generation.
export function GET(req: NextRequest) { return review(req, false); }
export function POST(req: NextRequest) { return review(req, true); }

async function review(req: NextRequest, generate: boolean) {
  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    await connectMongo();
    const context = await reportContext(userId, req.nextUrl.searchParams.get('timezone'), 7);
    if (!context.isPlus) return NextResponse.json({ locked: true });
    const weekKey = `${context.range.from}-v${PROMPT_VERSION}`;
    const cached = await WeeklyInsightModel.findOne({ userId, weekKey }).lean();
    const refresh = generate && req.nextUrl.searchParams.get('refresh') === '1';
    if (!refresh && cached?.headline && cached.takeaway && cached.findings?.length && cached.focus) {
      const { headline, takeaway, findings, focus } = cached;
      return NextResponse.json({ ready: true, weekKey, headline, takeaway, findings, focus, cached: true });
    }

    if (!generate && req.nextUrl.searchParams.has('cached')) {
      return NextResponse.json({ locked: false, weekKey });
    }
    const report = await readReport(context);
    const ready = report.summary.planned >= 3 && report.summary.activeDays > 0;
    if (!ready || !generate) return NextResponse.json({ ready, weekKey, tooEarly: !ready });

    const facts = weeklyFacts(report);
    const content = JSON.stringify(refresh && cached ? {
      ...facts,
      previousSuggestion: cached.focus,
      request: 'Review the updated counts. Offer a different small experiment from the previous suggestion.',
    } : facts);
    const result = await paidCall(
      {
        userId,
        feature: 'insights',
        model: MODEL,
        inputBytes: byteLength(SYSTEM, content),
        maxOutputTokens: MAX_TOKENS,
        dailyLimit: 6,
      },
      () =>
        new Anthropic({ maxRetries: 0 }).messages.create({
          model: MODEL,
          max_tokens: MAX_TOKENS,
          system: SYSTEM,
          messages: [{ role: 'user', content }],
        }),
    );
    if (!result.ok) {
      return NextResponse.json({ locked: false, weekKey, failed: true, limited: result.reason === 'rate' });
    }
    const response = result.value;

    const block = response.content[0];
    const raw = block?.type === 'text' ? block.text : '';
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) {
      return NextResponse.json({ locked: false, weekKey, failed: true });
    }

    const parsed = schema.safeParse(JSON.parse(match[0]));
    if (!parsed.success || !facts.observations[parsed.data.observation]) {
      return NextResponse.json({ weekKey, failed: true });
    }
    const { headline, takeaway, focus, backup, check, observation } = parsed.data;
    const findings = [
      { label: 'What I noticed', detail: facts.observations[observation] },
      { label: 'On a busy day', detail: backup },
      { label: 'At week’s end', detail: check },
    ];
    await WeeklyInsightModel.updateOne(
      { userId, weekKey },
      {
        $set: {
          headline,
          takeaway,
          findings,
          focus,
          model: MODEL,
          inputTokens: response.usage.input_tokens,
          outputTokens: response.usage.output_tokens,
        },
        $setOnInsert: { userId, weekKey },
      },
      { upsert: true },
    );

    return NextResponse.json({
      locked: false,
      weekKey,
      headline,
      takeaway,
      findings,
      focus,
      ready: true, cached: false,
    });
  } catch (error) {
    console.error('Weekly insight failed:', error);
    return NextResponse.json({ locked: false, failed: true });
  }
}
