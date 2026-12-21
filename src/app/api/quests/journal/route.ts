import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import { z } from 'zod';
import { requireSessionAuth } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import JournalNoteModel from '@/lib/models/JournalNote';
import PromptAnswerModel from '@/lib/models/PromptAnswer';
import { getZonedToday } from '@/lib/utils';
import { resolveEconomyTimezone } from '@/lib/economy/guards';
import { journalProgress, rewardJournalNote } from '@/lib/economy/journalServer';
import {
  JOURNAL_TAG_LIMIT, JOURNAL_TEXT_MAX, MOODS, journalTagOptions, normalizeJournalTag,
  isPersonalTag, tagNameTaken, uniqueJournalTags, validJournalTag, type JournalEntry, type JournalPage,
} from '@/lib/journal';

const PAGE_SIZE = 30;
const privateKinds = { $in: ['journal', 'checkin'] };
const order = { createdAt: -1, _id: -1 } as const;
const tagLabel = z.string().transform(normalizeJournalTag).refine(validJournalTag);
const tagEdit = z.object({
  original: tagLabel.refine(isPersonalTag),
  replacement: tagLabel.nullable(),
});
const input = z.object({
  requestId: z.string().regex(/^[\w-]{12,80}$/),
  timezone: z.string().min(1).max(100).default('UTC'),
  mood: z.enum(MOODS).optional(),
  tags: z.array(tagLabel).max(JOURNAL_TAG_LIMIT).transform(uniqueJournalTags).default([]),
  text: z.string().max(JOURNAL_TEXT_MAX).trim().optional(),
}).refine(({ mood, text, tags }) => mood || (text && !tags.length));

function failure(status: number) {
  return NextResponse.json({ error: status === 401 ? 'Unauthorized' : status === 400 ? 'Invalid entry' : 'Journal unavailable' }, { status });
}

function tagUsage(userId: string) {
  return JournalNoteModel.aggregate<{ label: string; count: number; lastUsed: Date }>([
    { $match: { userId, 'tags.0': { $exists: true } } },
    { $unwind: '$tags' },
    { $group: { _id: '$tags', count: { $sum: 1 }, lastUsed: { $max: '$createdAt' } } },
    { $project: { _id: 0, label: '$_id', count: 1, lastUsed: 1 } },
  ]);
}

export async function PATCH(req: NextRequest) {
  const auth = await requireSessionAuth().catch(() => null);
  if (!auth) return failure(401);
  const parsed = tagEdit.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return failure(400);
  const { original, replacement } = parsed.data;
  try {
    await connectMongo();
    const labels = (await tagUsage(auth.uid)).map(row => row.label);
    if (replacement && tagNameTaken(labels, original, replacement)) {
      return NextResponse.json({ error: 'Tag name already used' }, { status: 409 });
    }
    // Match exact stored spellings, including older entries with different capitalization.
    const variants = labels.filter(label => label.toLowerCase() === original.toLowerCase());
    if (variants.length) {
      const filter = { userId: auth.uid, tags: { $in: variants } };
      if (replacement === null) {
        await JournalNoteModel.updateMany(filter, { $pull: { tags: { $in: variants } } });
      } else {
        await JournalNoteModel.updateMany(filter, { $set: { 'tags.$[tag]': replacement } },
          { arrayFilters: [{ tag: { $in: variants } }] });
      }
    }
    return NextResponse.json(journalTagOptions(await tagUsage(auth.uid)), {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch {
    return failure(500);
  }
}

export async function GET(req: NextRequest) {
  const auth = await requireSessionAuth().catch(() => null);
  if (!auth) return failure(401);
  const cursor = req.nextUrl.searchParams.get('before');
  const match = cursor?.match(/^(\d{1,13})-([a-f0-9]{24})$/);
  if (cursor && !match) return failure(400);

  try {
    await connectMongo();
    if (req.nextUrl.searchParams.get('view') === 'tags') {
      // Count saved check-ins across the whole journal, independent of history pagination.
      const usage = await tagUsage(auth.uid);
      return NextResponse.json(journalTagOptions(usage), { headers: { 'Cache-Control': 'private, no-store' } });
    }
    if (req.nextUrl.searchParams.get('view') === 'progress') {
      const zone = await resolveEconomyTimezone(auth.uid, req.nextUrl.searchParams.get('timezone'));
      return NextResponse.json(await journalProgress(auth.uid, getZonedToday(zone)), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    // Both collections use the same ordering and boundary, including timestamp ties.
    const before = match && new Date(Number(match[1]));
    const filter = {
      userId: auth.uid,
      ...(before && match && { $or: [
        { createdAt: { $lt: before } },
        { createdAt: before, _id: { $lt: new Types.ObjectId(match[2]) } },
      ] }),
    };
    const [notes, answers] = await Promise.all([
      JournalNoteModel.find(filter).sort(order).limit(PAGE_SIZE + 1).lean(),
      PromptAnswerModel.find({ ...filter, kind: privateKinds }).sort(order).limit(PAGE_SIZE + 1).lean(),
    ]);
    const entries: JournalEntry[] = [
      ...notes.map((note): JournalEntry => ({
        id: String(note._id), createdAt: note.createdAt.toISOString(), dayKey: note.dayKey,
        text: note.text,
        ...(note.mood ? { kind: 'mood', mood: note.mood, tags: note.tags } : { kind: 'note' }),
      })),
      ...answers.map((answer): JournalEntry => ({
        id: String(answer._id), createdAt: answer.createdAt.toISOString(), dayKey: answer.dayKey,
        kind: answer.kind === 'checkin' ? 'checkin' : 'journal', question: answer.question,
        text: answer.text, optionId: answer.optionId, optionLabel: answer.optionLabel, optionEmoji: answer.optionEmoji,
      })),
    ];
    entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    const last = entries[PAGE_SIZE - 1];
    return NextResponse.json<JournalPage>({
      entries: entries.slice(0, PAGE_SIZE),
      nextCursor: entries.length > PAGE_SIZE ? `${Date.parse(last.createdAt)}-${last.id}` : null,
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return failure(500);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireSessionAuth().catch(() => null);
  if (!auth) return failure(401);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return failure(400);
  const { requestId, timezone, mood, tags, text } = parsed.data;
  try {
    await connectMongo();
    const zone = await resolveEconomyTimezone(auth.uid, timezone);
    const note = await JournalNoteModel.findOneAndUpdate(
      { userId: auth.uid, requestId },
      { $setOnInsert: {
        dayKey: getZonedToday(zone), mood, tags, text: text || undefined,
      } },
      { upsert: true, new: true },
    ).lean();
    if (!note) return failure(500);
    const reward = await rewardJournalNote(note);
    return NextResponse.json({ ok: true, ...reward }, { status: 201 });
  } catch {
    return failure(500);
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireSessionAuth().catch(() => null);
  if (!auth) return failure(401);
  const id = req.nextUrl.searchParams.get('id') ?? '';
  if (!/^[a-f0-9]{24}$/i.test(id)) return failure(400);
  try {
    await connectMongo();
    const filter = { _id: id, userId: auth.uid };
    const result = await JournalNoteModel.deleteOne(filter);
    if (!result.deletedCount) await PromptAnswerModel.deleteOne({ ...filter, kind: privateKinds });
    return NextResponse.json({ ok: true });
  } catch {
    return failure(500);
  }
}
