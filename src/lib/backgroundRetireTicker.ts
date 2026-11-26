import { BACKGROUNDS_RETIRED } from '@/lib/backgrounds/constants';

const RETRY_MS = 30_000;

type GlobalWithBackgroundRetire = typeof globalThis & {
  backgroundRetireStart?: Promise<void>;
};

export function startBackgroundRetire(): Promise<void> {
  if (!BACKGROUNDS_RETIRED) return Promise.resolve();
  const g = globalThis as GlobalWithBackgroundRetire;
  if (g.backgroundRetireStart) return g.backgroundRetireStart;

  const attempt = async (): Promise<void> => {
    try {
      const { ensureBackgroundsRetired } = await import('@/lib/backgrounds/retire');
      await ensureBackgroundsRetired();
    } catch (err) {
      console.error('Background retirement failed, retrying:', err);
      const timer = setTimeout(() => void attempt(), RETRY_MS);
      if (typeof timer.unref === 'function') timer.unref();
    }
  };

  g.backgroundRetireStart = attempt();
  return g.backgroundRetireStart;
}
