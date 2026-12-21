'use client';

import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { BuddyStartFlow } from '../BuddyStartFlow';

export function BuddyTaskInvite({
  open, taskId, taskText, schedule, onClose, linkOnly = false,
}: {
  open: boolean;
  taskId: string;
  taskText: string;
  schedule?: string;
  onClose: () => void;
  linkOnly?: boolean;
}) {
  const { resolvedIndices } = useWardrobeIndices(open);
  return (
    <BuddyStartFlow
      open={open}
      onClose={onClose}
      linkOnly={linkOnly}
      indices={resolvedIndices}
      source={linkOnly ? 'chat' : 'task_detail'}
      presetGoal={{ kind: 'task', id: taskId, text: taskText, schedule: schedule ?? '' }}
    />
  );
}
