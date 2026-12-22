import { byteLength, paidCall } from '@/lib/aiBudget';
import { IDEA_TAG_HEADROOM } from '@/lib/habits/ideaLibrary';
import CalendarEventLinkModel from '@/lib/models/CalendarEventLink';
import QuestCategoryModel from '@/lib/models/QuestCategory';
import TaskModel, { type TaskDoc } from '@/lib/models/Task';
import { TaskSectionModel } from '@/lib/models/TaskSection';
import UserModel from '@/lib/models/User';
import { randomUUID } from '@/lib/uuid';
import { FREE_TAG_LIMIT, PREMIUM_TAG_LIMIT } from './limits';
import { SMART_TAG_MODEL, readSmartTags, replyTokens, requestSmartTags } from './smartTagModel';
import {
  SMART_TAG_SCHEMA,
  SMART_TAG_SYSTEM,
  goalKey,
  nextTagColor,
  planSmartTags,
  smartTagContent,
  tagKey,
  type SmartTagInput,
} from './smartTags';

const DAILY_LIMIT = 80;
const MAX_GOALS = 50;
const EXAMPLES_PER_TAG = 6;
const HISTORY_SIZE = 300;
const UNTAGGED_SIZE = 20;
const UNTAGGED_DAYS = 30;
const DAY = 86_400_000;

type Tag = { id: string; name: string; color: string };
export type AutoTagResult = {
  assigned: { taskId: string; tag: Tag }[];
  created: Tag[];
};
type Row = Pick<TaskDoc, 'id' | 'text' | 'notes' | 'tags' | 'createdAt' | 'repeatGroupId'> & {
  autoTagged?: boolean;
};
type TaggingUser = {
  tags?: ((Partial<Tag> & { auto?: boolean }) | string)[];
  premiumUntil?: Date;
  smartTags?: { off?: boolean; dismissed?: string[] };
  focusProfile?: { categoryTagMap?: { categoryId: string; tagIds?: string[] }[] };
};

const clip = (text: string, size: number) =>
  text.replace(/\s+/g, ' ').trim().slice(0, size);

function readTags(raw: TaggingUser['tags']): Tag[] {
  return (raw ?? []).flatMap((tag) => {
    if (typeof tag === 'string') return tag.trim() ? [{ id: tag, name: tag, color: '#22c55e' }] : [];
    return tag?.id && tag.name
      ? [{ id: tag.id, name: tag.name, color: tag.color ?? '#22c55e' }]
      : [];
  });
}

const untagged = { 'tags.0': { $exists: false } };

export async function askSmartTags(userId: string, input: SmartTagInput) {
  const content = smartTagContent(input);
  const result = await paidCall(
    {
      userId,
      feature: 'tags',
      model: SMART_TAG_MODEL,
      inputBytes: byteLength(SMART_TAG_SYSTEM, content, JSON.stringify(SMART_TAG_SCHEMA)),
      maxOutputTokens: replyTokens(input.goals.length),
      dailyLimit: DAILY_LIMIT,
    },
    () => requestSmartTags(content, input.goals.length),
  );
  return result.ok ? readSmartTags(result.value) : null;
}

const queues = new Map<string, Promise<unknown>>();

export function autoTagTasks(
  userId: string,
  taskIds: string[],
  ask: typeof askSmartTags | null = askSmartTags,
): Promise<AutoTagResult> {
  const previous = queues.get(userId) ?? Promise.resolve();
  const work = previous.catch(() => {}).then(() => tagNow(userId, taskIds, ask));
  queues.set(userId, work);
  const clear = () => {
    if (queues.get(userId) === work) queues.delete(userId);
  };
  work.then(clear, clear);
  return work;
}

async function importedFromCalendar(userId: string) {
  const links = await CalendarEventLinkModel.find({ userId, origin: 'calendar' })
    .select('taskId repeatGroupId')
    .lean();
  return new Set(
    links.flatMap((link) => [link.taskId, link.repeatGroupId]).filter((id): id is string => !!id),
  );
}

async function tagNow(
  userId: string,
  taskIds: string[],
  ask: typeof askSmartTags | null,
): Promise<AutoTagResult> {
  const nothing: AutoTagResult = { assigned: [], created: [] };
  const user = await UserModel.findById(userId)
    .select('tags premiumUntil smartTags focusProfile.categoryTagMap')
    .lean<TaggingUser>();
  if (!user || user.smartTags?.off) return nothing;

  const base = {
    userId,
    type: { $ne: 'focus-area' as const },
    deletedAt: null,
    isTutorial: { $ne: true },
    isStarter: { $ne: true },
  };
  const fields = 'id text notes tags createdAt autoTagged repeatGroupId';
  const [requested, history, imported] = await Promise.all([
    TaskModel.find({ ...base, ...untagged, autoTagged: { $ne: true }, id: { $in: taskIds.slice(0, MAX_GOALS) } })
      .select(fields)
      .lean<Row[]>(),
    TaskModel.find({ ...base, id: { $nin: taskIds } })
      .sort({ createdAt: -1 })
      .limit(HISTORY_SIZE)
      .select(fields)
      .lean<Row[]>(),
    importedFromCalendar(userId),
  ]);
  const own = (row: Row) =>
    !imported.has(row.id) && !(row.repeatGroupId && imported.has(row.repeatGroupId));
  const goals = groupByText(requested.filter(own));
  const allTags = readTags(user.tags);
  if (!goals.size) return { created: [], assigned: await assignedTags(userId, taskIds, allTags) };

  const premium = !!user.premiumUntil && new Date(user.premiumUntil) > new Date();
  const limit = premium ? PREMIUM_TAG_LIMIT : FREE_TAG_LIMIT;
  const usable = allTags.slice(0, limit);
  const idByRef = new Map<string, string>();
  for (const tag of usable) idByRef.set(tag.name, tag.id);
  for (const tag of usable) idByRef.set(tag.id, tag.id);

  const assignments = new Map<string, string>();
  const refused = new Set<string>();
  const examples = new Map<string, Map<string, string>>();
  const loose = new Map<string, Row[]>();
  const remembered = new Map<string, string | null>();
  for (const row of history) {
    if (!own(row)) continue;
    const key = goalKey(row.text);
    if (!key) continue;
    const tagIds = (row.tags ?? []).flatMap((id) => idByRef.get(id) ?? []);
    if (!remembered.has(key) && (tagIds.length || row.autoTagged))
      remembered.set(key, tagIds[0] ?? null);
    for (const id of tagIds) {
      const seen = examples.get(id) ?? new Map<string, string>();
      if (seen.size < EXAMPLES_PER_TAG && !seen.has(key)) seen.set(key, clip(row.text, 80));
      examples.set(id, seen);
    }
    if (
      !row.tags?.length && !row.autoTagged && !goals.has(key) &&
      Date.now() - new Date(row.createdAt).getTime() < UNTAGGED_DAYS * DAY &&
      (loose.has(key) || loose.size < UNTAGGED_SIZE)
    )
      loose.set(key, (loose.get(key) ?? []).concat(row));
  }
  goals.forEach((_, key) => {
    const tagId = remembered.get(key);
    if (tagId) assignments.set(key, tagId);
    else if (tagId === null) refused.add(key);
  });

  const created: Tag[] = [];
  const relatedIds = new Map<string, string[]>();
  const open = Array.from(goals.keys()).filter((key) => !assignments.has(key) && !refused.has(key));
  if (open.length && ask) {
    const areas = await areaNames(user);
    const looseKeys = Array.from(loose.keys());
    const input: SmartTagInput = {
      tags: usable.map((tag, index) => ({
        ref: 'T' + (index + 1),
        id: tag.id,
        name: tag.name,
        area: areas.get(tag.id),
        examples: Array.from(examples.get(tag.id)?.values() ?? []),
      })),
      recentUntagged: looseKeys.map((key, index) => ({
        ref: 'U' + (index + 1),
        text: clip(loose.get(key)![0].text, 100),
      })),
      avoid: (user.smartTags?.dismissed ?? []).slice(-30),
      goals: open.map((key, index) => {
        const row = goals.get(key)![0];
        const notes = clip(row.notes ?? '', 240);
        return { ref: 'G' + (index + 1), text: clip(row.text, 160), ...(notes ? { notes } : {}) };
      }),
    };
    const reply = await ask(userId, input);
    if (reply) {
      const goalFor = (ref: string) => open[Number(ref.slice(1)) - 1];
      const room = Math.max(0, limit - IDEA_TAG_HEADROOM - allTags.length);
      const plan = planSmartTags(input, reply, room, allTags);
      for (const { ref, tagId } of plan.existing) assignments.set(goalFor(ref), tagId);
      for (const group of plan.created) {
        const tag = await createAutoTag(
          userId, group.name, nextTagColor(allTags.concat(created).map((item) => item.color)), limit,
        );
        if (!tag) continue;
        created.push(tag);
        for (const ref of group.goals) assignments.set(goalFor(ref), tag.id);
        relatedIds.set(
          tag.id,
          group.related.flatMap((ref) =>
            loose.get(looseKeys[Number(ref.slice(1)) - 1])!.map((row) => row.id),
          ),
        );
      }
    }
  }

  const idsByTag = new Map<string, string[]>(relatedIds);
  assignments.forEach((tagId, key) => {
    idsByTag.set(tagId, (idsByTag.get(tagId) ?? []).concat(goals.get(key)!.map((row) => row.id)));
  });
  await Promise.all(Array.from(idsByTag, ([tagId, ids]) => applyTag(userId, tagId, ids)));
  if (!idsByTag.size) return nothing;
  const dropped = await dropEmptyAutoTags(userId, created.map((tag) => tag.id));

  return {
    created: created.filter((tag) => !dropped.includes(tag.id)),
    assigned: await assignedTags(userId, taskIds, allTags.concat(created)),
  };
}

async function assignedTags(userId: string, taskIds: string[], tags: Tag[]) {
  const byId = new Map(tags.map((tag) => [tag.id, tag]));
  const rows = await TaskModel.find({ userId, id: { $in: taskIds }, autoTagged: true })
    .select('id tags')
    .lean<Pick<TaskDoc, 'id' | 'tags'>[]>();
  return rows.flatMap((row) => {
    const tag = byId.get(row.tags?.[0] ?? '');
    return tag ? [{ taskId: row.id, tag }] : [];
  });
}

function groupByText(rows: Row[]) {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const key = goalKey(row.text);
    if (key) groups.set(key, (groups.get(key) ?? []).concat(row));
  }
  return groups;
}

async function areaNames(user: TaggingUser) {
  const map = user.focusProfile?.categoryTagMap ?? [];
  const names = new Map<string, string>();
  if (!map.length) return names;
  const categories = await QuestCategoryModel.find({
    categoryId: { $in: map.map((entry) => entry.categoryId) },
  })
    .select('categoryId name')
    .lean();
  const nameById = new Map(categories.map((item) => [item.categoryId, item.name]));
  for (const entry of map)
    for (const id of entry.tagIds ?? []) {
      const name = nameById.get(entry.categoryId as never);
      if (name) names.set(id, name);
    }
  return names;
}

async function createAutoTag(userId: string, name: string, color: string, limit: number) {
  const fresh = await UserModel.findById(userId).select('tags').lean<TaggingUser>();
  const twin = readTags(fresh?.tags).find((tag) => tagKey(tag.name) === tagKey(name));
  if (twin) return twin;
  const tag: Tag = { id: randomUUID(), name, color };
  const saved = await UserModel.updateOne(
    { _id: userId, ['tags.' + (limit - 1)]: { $exists: false }, 'tags.name': { $ne: name } },
    { $push: { tags: { ...tag, auto: true } } },
  );
  return saved.modifiedCount ? tag : null;
}

export async function dropEmptyAutoTags(userId: string, tagIds: string[]) {
  if (!tagIds.length) return [];
  const [user, used, linked] = await Promise.all([
    UserModel.findById(userId).select('tags focusProfile.categoryTagMap').lean<TaggingUser>(),
    TaskModel.distinct('tags', { userId, tags: { $in: tagIds } }),
    TaskSectionModel.distinct('tagIds', { userId, tagIds: { $in: tagIds } }),
  ]);
  const keep = new Set<string>([
    ...used,
    ...linked,
    ...(user?.focusProfile?.categoryTagMap ?? []).flatMap((entry) => entry.tagIds ?? []),
  ]);
  const empty = (user?.tags ?? []).flatMap((tag) =>
    typeof tag === 'object' && tag.auto && tag.id && tagIds.includes(tag.id) && !keep.has(tag.id)
      ? [tag.id]
      : [],
  );
  if (empty.length)
    await UserModel.updateOne({ _id: userId }, { $pull: { tags: { id: { $in: empty } } } });
  return empty;
}

async function applyTag(userId: string, tagId: string, ids: string[]) {
  const filter = { userId, id: { $in: ids }, deletedAt: null, ...untagged };
  const section = await TaskSectionModel.findOne({ userId, tagIds: tagId }).select('id').lean();
  if (section)
    await TaskModel.updateMany(
      { ...filter, sectionId: null },
      { $set: { tags: [tagId], autoTagged: true, sectionId: section.id } },
    );
  await TaskModel.updateMany(filter, { $set: { tags: [tagId], autoTagged: true } });
}
