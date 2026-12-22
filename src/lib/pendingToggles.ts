type ToggleableTask = {
  id: string;
  completed: boolean;
  type?: string;
  streak?: number;
};

export type PendingToggle = { taskId: string; completed: boolean };

const pending = new Map<string, PendingToggle>();

export function beginToggle(taskId: string, completed: boolean): PendingToggle {
  const toggle = { taskId, completed };
  pending.set(taskId, toggle);
  return toggle;
}

export function isLatestToggle(toggle: PendingToggle) {
  return pending.get(toggle.taskId) === toggle;
}

export function endToggle(toggle: PendingToggle) {
  if (isLatestToggle(toggle)) pending.delete(toggle.taskId);
}

export function withCompletion<T extends ToggleableTask>(
  task: T,
  completed: boolean,
): T {
  if (task.completed === completed) return task;
  const streak =
    task.type === 'weekly'
      ? Math.max(0, (task.streak ?? 0) + (completed ? 1 : -1))
      : task.streak;
  return { ...task, completed, streak };
}

export function withPendingToggles<T extends { tasks?: ToggleableTask[] }>(
  data: T,
): T {
  if (pending.size === 0 || !Array.isArray(data?.tasks)) return data;
  return {
    ...data,
    tasks: data.tasks.map((task) => {
      const toggle = pending.get(task.id);
      return toggle ? withCompletion(task, toggle.completed) : task;
    }),
  };
}
