'use client';

import { deferred } from '@/lib/deferred';

export const QuickAddSheet = deferred(
  () => import('@/components/ui/QuickAddSheet').then((m) => m.default),
  { priority: 0 },
);
export const TaskDetailSheet = deferred(
  () => import('@/components/board/TaskDetailSheet').then((m) => m.default),
  { priority: 0 },
);
export const FrogodoroSheet = deferred(
  () => import('@/components/ui/FrogodoroSheet').then((m) => m.default),
  { priority: 2 },
);
export const GiftBoxOpening = deferred(
  () => import('@/components/ui/gift-box/GiftBoxOpening').then((m) => m.default),
  { priority: 2 },
);
export const PlusUpgradeModal = deferred(
  () => import('@/components/ui/PlusUpgradeModal').then((m) => m.PlusUpgradeModal),
  { priority: 3 },
);
export const OpenGift = deferred(
  () => import('@/components/ui/friends/GiftInbox').then((m) => m.OpenGift),
  { priority: 4 },
);
export const TagsPopup = deferred(
  () => import('@/components/ui/TagsPopup').then((m) => m.default),
  { priority: 1 },
);
export const PlacePicker = deferred(() => import('./PlacePicker').then((m) => m.PlacePicker), { priority: 1 });
