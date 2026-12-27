'use client';

import { useIdleImageWarmup } from '@/lib/imageWarmup';
import { useSettled } from '@/lib/settled';

const GLOBAL_MODAL_ART = ['/invitefrog.webp', '/premium-cover.webp'] as const;

export function ImageWarmup() {
  useIdleImageWarmup(GLOBAL_MODAL_ART, useSettled());
  return null;
}
