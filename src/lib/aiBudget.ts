import Anthropic from '@anthropic-ai/sdk';
import connectMongo from '@/lib/mongoose';
import { AiBudget, AiCharge } from '@/lib/models/AiBudget';
import { takeProviderSlot } from '@/lib/requestWindow';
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
  | 'unavailable'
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

// A depleted account affects every chat on this instance. Give the provider a
// short cooldown without delaying local task creation or recording more holds.
let anthropicRetryAfter = 0;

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
  if (Date.now() < anthropicRetryAfter) return { ok: false, reason: 'unavailable' };
  const upper = upperBoundMicros(
    input.model,
    input.inputBytes,
    input.maxOutputTokens,
  );
  if (upper === null) return { ok: false, reason: 'unpriced' };
  return meteredCall(input, upper, call, (value) => costMicros(input.model, value.usage));
}

export class ProviderRejected extends Error {}

export async function paidTranscription<T>(userId: string, seconds: number, call: () => Promise<T>) {
  // Groq Whisper Large V3 Turbo costs $0.04 per hour with a ten-second minimum.
  const charge = Math.ceil(Math.max(10, Math.ceil(seconds)) * 40_000 / 3600);
  return meteredCall(
    { userId, feature: 'voice', model: 'whisper-large-v3-turbo', dailyLimit: 40 },
    charge, call, () => charge,
  );
}

async function meteredCall<T>(
  input: { userId: string; feature: string; model: string; dailyLimit?: number },
  upper: number,
  call: () => Promise<T>,
  actualCost: (value: T) => number | null,
): Promise<{ ok: true; value: T } | { ok: false; reason: AiDenied }> {
  if (process.env.AI_PAID_DISABLED === '1') return { ok: false, reason: 'off' };
  let ticket: { id: string; month: string };
  try {
    await connectMongo();
    const perDay = input.dailyLimit ?? 60;
    if (!(await takeProviderSlot(input.userId, input.feature, perDay)))
      return { ok: false, reason: 'rate' };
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
    const maybeBilled = !(error instanceof ProviderRejected) && (
      error instanceof Anthropic.APIConnectionError ||
      !(error instanceof Anthropic.APIError) ||
      (error.status ?? 500) >= 500
    );
    if (maybeBilled) await hold(ticket.id).catch(() => {});
    else await release(ticket.id).catch(() => {});
    if (error instanceof Anthropic.APIError && error.status === 400 &&
        /credit balance is too low/i.test(error.message)) {
      anthropicRetryAfter = Date.now() + 60_000;
      console.warn('Anthropic billing unavailable. Paid text requests paused for one minute.');
      return { ok: false, reason: 'unavailable' };
    }
    console.error('Paid AI call failed', input.feature, error instanceof Error ? error.name : 'unknown');
    return { ok: false, reason: 'failed' };
  }
  const actual = actualCost(value);
  if (actual === null || !Number.isSafeInteger(actual) || actual < 0) await hold(ticket.id).catch(() => {});
  else await settle(ticket.id, actual).catch(() => hold(ticket.id).catch(() => {}));
  return { ok: true, value };
}

export const byteLength = (...parts: string[]) =>
  parts.reduce((sum, part) => sum + Buffer.byteLength(part, 'utf8'), 0);
