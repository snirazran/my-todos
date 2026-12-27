'use client';

import { loadSentryExtras } from '@/lib/sentryExtras';

export async function openBugReport(): Promise<boolean> {
  const { getFeedback } = await loadSentryExtras();
  const feedback = getFeedback();
  if (!feedback) return false;
  const form = await feedback.createForm();
  form.appendToDom();
  form.open();
  return true;
}
