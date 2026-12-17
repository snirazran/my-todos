import Anthropic from '@anthropic-ai/sdk';
import connectMongo from '@/lib/mongoose';
import { AiBudget, AiCharge } from '@/lib/models/AiBudget';
import { randomUUID } from '@/lib/uuid';

type Price = { input: number; output: number };
const PRICES: Record<string, Price> = {
  'claude-haiku-5-5': { input: 100_000, output: 500_000 },
  'claude-haiku-4-5': { input: 1_000_000, output: 5_000_000 },
};
const ALERTS = [10_000_000, 16_000_000, 19_000_000];
const INPUT_MARGIN = 1_200;

export type AiUsage = {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
};
export type AiDenied =
  | 'off'
  | 'unpriced'
  | 'limit'
  | 'rate'
  | 'ledger'
  | 'failed';
export type BudgetOptions = { month?: string; capMicros?: number };

export const monthKey = (now = new Date()) => now.toISOString().slice(0, 7);

export function capMicros() {
  const usd = Number(process.env.AI_MONTHLY_CAP_USD ?? 20);
  return Number.isFinite(usd) && usd >= 0 ? Math.round(usd * 1_000_000) : 0;
}

export function costMicros(model: string, usage: AiUsage) {
  const price = PRICES[model];
  if (!price) return null;
  const input =
    usage.input_tokens +
    (usage.cache_creation_input_tokens ?? 0) * 1.25 +
    (usage.cache_read_input_tokens ?? 0) * 0.1;
  return Math.ceil(
    (input * price.input + usage.output_tokens * price.output) / 1_000_000,
  );
}

export function upperBoundMicros(
  model: string,
  inputBytes: number,
  maxOutputTokens: number,
) {
  return costMicros(model, {
    input_tokens: inputBytes + INPUT_MARGIN,
    output_tokens: maxOutputTokens,
  });
}

export async function reserve(
  input: {
    userId: string;
    feature: string;
    model: string;
    upperMicros: number;
  },
  options: BudgetOptions = {},
): Promise<{ id: string; month: string } | { denied: AiDenied }> {
  const month = options.month ?? monthKey();
  const cap = options.capMicros ?? capMicros();
  const upper = Math.ceil(input.upperMicros);
  if (!(upper > 0) || upper > cap) return { denied: 'limit' };
  try {
    await AiBudget.updateOne(
      { _id: month },
      { $setOnInsert: { spentMicros: 0, reservedMicros: 0 } },
      { upsert: true },
    ).catch((error: { code?: number }) => {
      if (error?.code !== 11000) throw error;
    });
    const held = await AiBudget.findOneAndUpdate(
      {
        _id: month,
        $expr: {
          $lte: [
            {
              $add: [
                { $ifNull: ['$spentMicros', 0] },
                { $ifNull: ['$reservedMicros', 0] },
                upper,
              ],
            },
            cap,
          ],
        },
      },
      { $inc: { reservedMicros: upper } },
    ).lean();
    if (!held) return { denied: 'limit' };
  } catch {
    return { denied: 'ledger' };
  }
  const id = randomUUID();
  try {
    await AiCharge.create({
      _id: id,
      month,
      userId: input.userId,
      feature: input.feature,
      model: input.model,
      reservedMicros: upper,
      status: 'reserved',
    });
  } catch {
    await AiBudget.updateOne(
      { _id: month },
      { $inc: { reservedMicros: -upper } },
    ).catch(() => {});
    return { denied: 'ledger' };
  }
  return { id, month };
}

export async function settle(id: string, actualMicros: number) {
  const charge = await AiCharge.findOneAndUpdate(
    { _id: id, status: 'reserved' },
    { $set: { status: 'settled', actualMicros } },
  ).lean<{ month: string; reservedMicros: number }>();
  if (!charge) return false;
  const budget = await AiBudget.findOneAndUpdate(
    { _id: charge.month },
    {
      $inc: { reservedMicros: -charge.reservedMicros, spentMicros: actualMicros },
    },
    { new: true },
  ).lean<{ spentMicros: number; alerts?: number[] }>();
  if (budget) {
    const crossed = ALERTS.filter(
      (mark) =>
        budget.spentMicros >= mark && (budget.alerts ?? []).indexOf(mark) < 0,
    );
    if (crossed.length) {
      await AiBudget.updateOne(
        { _id: charge.month },
        { $addToSet: { alerts: { $each: crossed } } },
      );
      console.warn(
        'AI budget alert: spend passed $' +
          crossed.map((mark) => mark / 1_000_000).join(', $') +
          ' in ' +
          charge.month,
      );
    }
  }
  return true;
}

export async function release(id: string) {
  const charge = await AiCharge.findOneAndUpdate(
    { _id: id, status: 'reserved' },
    { $set: { status: 'released', actualMicros: 0 } },
  ).lean<{ month: string; reservedMicros: number }>();
  if (!charge) return false;
  await AiBudget.updateOne(
    { _id: charge.month },
    { $inc: { reservedMicros: -charge.reservedMicros } },
  );
  return true;
}

export async function hold(id: string) {
  await AiCharge.updateOne(
    { _id: id, status: 'reserved' },
    { $set: { status: 'uncertain' } },
  );
}

export async function paidCall<T extends { usage: AiUsage }>(
  input: {
    userId: string;
    feature: string;
    model: string;
    inputBytes: number;
    maxOutputTokens: number;
    dailyLimit?: number;
  },
  call: () => Promise<T>,
): Promise<{ ok: true; value: T } | { ok: false; reason: AiDenied }> {
  if (process.env.AI_PAID_DISABLED === '1') return { ok: false, reason: 'off' };
  const upper = upperBoundMicros(
    input.model,
    input.inputBytes,
    input.maxOutputTokens,
  );
  if (upper === null) return { ok: false, reason: 'unpriced' };
  let ticket: { id: string; month: string };
  try {
    await connectMongo();
    const perDay = input.dailyLimit ?? 60;
    const recent = await AiCharge.countDocuments({
      userId: input.userId,
      feature: input.feature,
      createdAt: { $gt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      status: { $ne: 'released' },
    });
    if (recent >= perDay) return { ok: false, reason: 'rate' };
    const reserved = await reserve({ ...input, upperMicros: upper });
    if ('denied' in reserved) return { ok: false, reason: reserved.denied };
    ticket = reserved;
  } catch {
    return { ok: false, reason: 'ledger' };
  }
  let value: T;
  try {
    value = await call();
  } catch (error) {
    const maybeBilled =
      error instanceof Anthropic.APIConnectionError ||
      !(error instanceof Anthropic.APIError) ||
      (error.status ?? 500) >= 500;
    if (maybeBilled) await hold(ticket.id).catch(() => {});
    else await release(ticket.id).catch(() => {});
    console.error('Paid AI call failed (' + input.feature + '):', error);
    return { ok: false, reason: 'failed' };
  }
  const actual = costMicros(input.model, value.usage);
  if (actual === null) await hold(ticket.id).catch(() => {});
  else await settle(ticket.id, actual).catch(() => hold(ticket.id).catch(() => {}));
  return { ok: true, value };
}

export const byteLength = (...parts: string[]) =>
  parts.reduce((sum, part) => sum + Buffer.byteLength(part, 'utf8'), 0);
