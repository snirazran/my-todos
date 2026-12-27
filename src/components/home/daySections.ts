import { create } from 'zustand';
import type { Task } from '@/components/board/helpers';
import type { TaskSection } from '@/hooks/useTaskData';

export type DayRow =
  | { kind: 'task'; task: Task }
  | { kind: 'header'; section: TaskSection; count: number; doneCount: number; collapsed: boolean };

export type DayPlace = {
  sectionId: string | null;
  before?: string;
  after?: string;
  shownSections: string[];
};

const collapseKey = (date: string, sectionId: string) => `${date}:${sectionId}`;

export const useDayCollapse = create<{
  collapsed: ReadonlySet<string>;
  setCollapsed: (date: string, sectionId: string, value: boolean) => void;
}>((set) => ({
  collapsed: new Set(),
  setCollapsed: (date, sectionId, value) =>
    set((state) => {
      const key = collapseKey(date, sectionId);
      if (state.collapsed.has(key) === value) return state;
      const collapsed = new Set(state.collapsed);
      if (value) collapsed.add(key);
      else collapsed.delete(key);
      return { collapsed };
    }),
}));

export const isCollapsedOn = (collapsed: ReadonlySet<string>, date: string, sectionId: string) =>
  collapsed.has(collapseKey(date, sectionId));

export function groupDayRows(
  list: Task[],
  sections: TaskSection[],
  isCollapsed: (sectionId: string) => boolean,
): DayRow[] {
  const groups = new Map<string | null, Task[]>([[null, []]]);
  const sorted = [...sections].sort((a, b) => a.order - b.order);
  for (const section of sorted) groups.set(section.id, []);
  for (const task of list) (groups.get(task.sectionId ?? null) ?? groups.get(null)!).push(task);
  const asRows = (tasks: Task[]): DayRow[] => tasks.map((task) => ({ kind: 'task', task }));
  const rows = asRows(groups.get(null)!);
  for (const section of sorted) {
    const tasks = groups.get(section.id)!;
    if (!tasks.length) continue;
    const collapsed = isCollapsed(section.id);
    rows.push({
      kind: 'header',
      section,
      count: tasks.length,
      doneCount: tasks.filter((t) => t.completed).length,
      collapsed,
    });
    if (!collapsed) rows.push(...asRows(tasks));
  }
  return rows;
}

export function sectionAfterDrop(task: Task, place: DayPlace | undefined): string | null {
  const own = task.sectionId ?? null;
  if (!place) return own;
  if (place.sectionId === null && own && !place.shownSections.includes(own)) return own;
  return place.sectionId;
}

export function slotIn(rest: Task[], place: DayPlace | undefined): number {
  if (!place) return rest.length;
  const before = place.before ? rest.findIndex((t) => t.id === place.before) : -1;
  if (before !== -1) return before;
  const after = place.after ? rest.findIndex((t) => t.id === place.after) : -1;
  if (after !== -1) return after + 1;
  const first = rest.findIndex((t) => (t.sectionId ?? null) === place.sectionId);
  return first === -1 ? rest.length : first;
}
